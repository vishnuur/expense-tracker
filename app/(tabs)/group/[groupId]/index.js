import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActionSheetIOS,
  Alert,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { FAB, Provider } from "react-native-paper";
import uuid from "react-native-uuid";
import { categories } from "../../../../constants/categories"; // adjust path
import { auth, db } from "../../../../firebaseConfig";
import GroupMembersAccordion from "../../../GroupMembersAccordian";

export default function GroupHistory() {
  const { groupId } = useLocalSearchParams();
  const router = useRouter();

  const navigation = useNavigation();
  const [group, setGroup] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  // Expense modal state
  const [expenseName, setExpenseName] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseCategory, setExpenseCategory] = useState(categories[0].id);
  const [paidBy, setPaidBy] = useState("");
  const [splitPercentages, setSplitPercentages] = useState({}); // { memberName: percent }
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState("all"); // "all" or "2025-10"
  const [settleModalVisible, setSettleModalVisible] = useState(false);
  const [fromMember, setFromMember] = useState("");
  const [toMember, setToMember] = useState("");
  const [settleAmount, setSettleAmount] = useState("");
  const [fabOpen, setFabOpen] = useState(false);
  const [addExpenseModalVisible, setAddExpenseModalVisible] = useState(false);

  useEffect(() => {
    if (group) {
      navigation.setOptions({ title: group.title });
      if (group.members.length > 0) setPaidBy(group.members[0].name);
      // default split equally
      const defaultSplit = {};
      group.members.forEach(
        (m) => (defaultSplit[m.name] = 100 / group.members.length)
      );
      setSplitPercentages(defaultSplit);
    }
  }, [group]);

  const filteredExpenses = (group?.expenses || [])
    .filter(
      (e) => selectedMonth === "all" || e.date.slice(0, 7) === selectedMonth
    )
    .sort((a, b) => new Date(b.date) - new Date(a.date)); // latest first

  useEffect(() => {
    if (!groupId) return;

    const unsub = onSnapshot(doc(db, "groups", groupId), (snap) => {
      if (snap.exists()) {
        setGroup({ id: snap.id, ...snap.data() });
      }
    });

    return () => unsub();
  }, [groupId]);

  const addExpense = async () => {
    if (!expenseName.trim() || !expenseAmount || isNaN(expenseAmount)) {
      Alert.alert("Invalid input", "Please enter a valid name and amount.");
      return;
    }

    // validate split percentages sum
    const sum = Object.values(splitPercentages).reduce(
      (a, b) => a + Number(b),
      0
    );
    if (Math.round(sum) !== 100) {
      Alert.alert("Invalid split", "Sum of split percentages must be 100.");
      return;
    }

    const newExpense = {
      id: editingExpenseId ? editingExpenseId : uuid.v4(),
      name: expenseName,
      amount: parseFloat(expenseAmount),
      category: expenseCategory,
      paidBy,
      split: { ...splitPercentages },
      date: new Date().toISOString(),
    };

    let updatedGroup;
    if (editingExpenseId) {
      // update existing expense
      updatedGroup = {
        ...group,
        expenses: group.expenses.map((e) =>
          e.id === editingExpenseId ? newExpense : e
        ),
      };
    } else {
      // add new expense
      updatedGroup = {
        ...group,
        expenses: [...group.expenses, newExpense],
      };
    }

    await updateDoc(doc(db, "groups", group.id), {
      expenses: updatedGroup.expenses,
    });
    // reset modal
    setExpenseName("");
    setExpenseAmount("");
    setExpenseCategory(categories[0].id);
    setPaidBy(group.members[0].name);
    const defaultSplit = {};
    group.members.forEach(
      (m) => (defaultSplit[m.name] = 100 / group.members.length)
    );
    setSplitPercentages(defaultSplit);
    setEditingExpenseId(null);
    setModalVisible(false);
  };

  const addSettlement = async () => {
    if (!fromMember || !toMember || !settleAmount || isNaN(settleAmount)) {
      alert("Please select members and enter a valid amount");
      return;
    }
    if (fromMember === toMember) {
      alert("From and To members cannot be the same");
      return;
    }

    const newSettlement = {
      id: uuid.v4(),
      from: fromMember,
      to: toMember,
      amount: parseFloat(settleAmount),
      date: new Date().toISOString(),
    };

    const updatedGroup = {
      ...group,
      settlements: [...(group.settlements || []), newSettlement],
    };

    await updateDoc(doc(db, "groups", group.id), {
      settlements: updatedGroup.settlements,
    });
    // reset modal
    setFromMember("");
    setToMember("");
    setSettleAmount("");
    setSettleModalVisible(false);
  };

  // update split percentage for member
  const updateSplit = (memberName, value) => {
    const updated = { ...splitPercentages, [memberName]: Number(value) };
    setSplitPercentages(updated);
  };

  const currentUserName = group?.members?.find(
    (m) => m.uid === auth.currentUser?.uid
  )?.name;

  // calculate balances
  const calculateBalances = () => {
    console.log(group?.members);
    if (!group || !group.expenses) return {};

    // Step 1: Start with all members at 0
    const balances = {};
    group?.members?.forEach((m) => (balances[m.name] = 0));

    // Step 2: Apply all expenses
    group.expenses.forEach((exp) => {
      const { amount, paidBy, split } = exp;
      group.members.forEach((m) => {
        if (m.name !== paidBy) {
          balances[m.name] -= (amount * split[m.name]) / 100;
          balances[paidBy] += (amount * split[m.name]) / 100;
        }
      });
    });

    // Step 3: Apply settlements
    if (group.settlements && group.settlements.length > 0) {
      group.settlements.forEach((s) => {
        // Whoever paid is reducing their debt
        balances[s.from] += parseFloat(s.amount);
        balances[s.to] -= parseFloat(s.amount);
      });
    }

    return balances;
  };

  const deleteExpense = async (expenseId) => {
    const updatedExpenses = group.expenses.filter((e) => e.id !== expenseId);

    await updateDoc(doc(db, "groups", group.id), {
      expenses: updatedExpenses,
    });
  };

  const selectedCategoryObj = categories.find((c) => c.id === expenseCategory);

  const getSimplifiedBalances = () => {
    const balances = calculateBalances();
    if (!currentUserName) return [];

    const results = [];

    Object.entries(balances).forEach(([member, amt]) => {
      if (member === currentUserName || amt === 0) return;

      if (amt < 0 && member === currentUserName) {
        // YOU OWE
        results.push({
          text: `You owe ₹${Math.abs(amt).toFixed(2)}`,
          type: "owe",
        });
      } else if (amt > 0 && member === currentUserName) {
        // YOU LENT
        results.push({
          text: `You lent ₹${amt.toFixed(2)}`,
          type: "lent",
        });
      } else if (amt > 0 && member !== currentUserName) {
        // THEY OWE YOU
        results.push({
          text: `${member} owes you ₹${amt.toFixed(2)}`,
          type: "lent",
        });
      } else if (amt < 0 && member !== currentUserName) {
        // YOU OWE THEM
        results.push({
          text: `You owe ${member} ₹${Math.abs(amt).toFixed(2)}`,
          type: "owe",
        });
      }
    });

    return results;
  };

  if (!group) return <Text>Loading...</Text>;

  return (
    <Provider>
      <View style={{ flex: 1, padding: 16, backgroundColor: "#f5f6fa" }}>
        {/* Group header */}
        <GroupMembersAccordion members={group.members} />

        {/* Balances */}
        <View
          style={{
            marginTop: 16,
            padding: 12,
            backgroundColor: "#fff",
            borderRadius: 12,
            shadowColor: "#000",
            shadowOpacity: 0.05,
            shadowRadius: 10,
            elevation: 3,
          }}
        >
          <Text style={{ fontWeight: "700", fontSize: 16, marginBottom: 8 }}>
            Balances:
          </Text>
          {getSimplifiedBalances().length === 0 ? (
            <Text style={{ color: "#666" }}>All settled up</Text>
          ) : (
            getSimplifiedBalances().map((b, idx) => (
              <Text
                key={idx}
                style={{
                  color: b.type === "owe" ? "#e53935" : "#2e7d32",
                  marginBottom: 4,
                  fontWeight: "600",
                }}
              >
                {b.text}
              </Text>
            ))
          )}
        </View>

        {/* Month Selector */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
            marginTop: 16,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: "700" }}>
            {selectedMonth === "all"
              ? "All Expenses"
              : `Expenses for ${new Date(selectedMonth + "-01").toLocaleString(
                  "default",
                  { month: "long", year: "numeric" }
                )}`}
          </Text>

          <View
            style={{
              borderWidth: 1,
              borderColor: "#ccc",
              borderRadius: 10,
              overflow: "hidden",
            }}
          >
            <Picker
              selectedValue={selectedMonth}
              onValueChange={(val) => setSelectedMonth(val)}
              style={{
                width: 160,
                height: 50,
                color: "#222", // <--- explicitly set text color
              }}
            >
              <Picker.Item label="All" value="all" />
              {[...new Set(group.expenses.map((e) => e.date.slice(0, 7)))].map(
                (month) => (
                  <Picker.Item
                    key={month}
                    label={new Date(month + "-01").toLocaleString(undefined, {
                      month: "long",
                      year: "numeric",
                    })}
                    value={month}
                  />
                )
              )}
            </Picker>
          </View>
        </View>

        {/* Expense List */}
        {group.expenses.length === 0 ? (
          <Text style={{ marginTop: 20, textAlign: "center", color: "#888" }}>
            No expenses yet.
          </Text>
        ) : (
          <FlatList
            data={filteredExpenses}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const owesData = Object.entries(item.split)
                .map(([member, percent]) => {
                  if (member === item.paidBy || percent <= 0) return null;

                  const owedAmount = (item.amount * percent) / 100;

                  // YOU PAID
                  if (item.paidBy === currentUserName) {
                    return {
                      text: `${member} owes you ₹${owedAmount.toFixed(2)}`,
                      type: "lent",
                    };
                  }

                  // YOU OWE
                  if (member === currentUserName) {
                    return {
                      text: `You owe ${item.paidBy} ₹${owedAmount.toFixed(2)}`,
                      type: "owe",
                    };
                  }

                  return null;
                })
                .filter(Boolean);

              const showActions = () => {
                if (Platform.OS === "ios") {
                  ActionSheetIOS.showActionSheetWithOptions(
                    {
                      options: ["Cancel", "Edit", "Delete"],
                      destructiveButtonIndex: 2,
                      cancelButtonIndex: 0,
                      title: item.name,
                    },
                    (buttonIndex) => {
                      if (buttonIndex === 1) {
                        setExpenseName(item.name);
                        setExpenseAmount(item.amount.toString());
                        setExpenseCategory(item.category);
                        setPaidBy(item.paidBy);
                        setSplitPercentages({ ...item.split });
                        setEditingExpenseId(item.id);
                        setModalVisible(true);
                      } else if (buttonIndex === 2) deleteExpense(item.id);
                    }
                  );
                } else {
                  Alert.alert(item.name, "Select an action", [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Edit",
                      onPress: () => {
                        setExpenseName(item.name);
                        setExpenseAmount(item.amount.toString());
                        setExpenseCategory(item.category);
                        setPaidBy(item.paidBy);
                        setSplitPercentages({ ...item.split });
                        setEditingExpenseId(item.id);
                        setModalVisible(true);
                      },
                    },
                    {
                      text: "Delete",
                      style: "destructive",
                      onPress: () => deleteExpense(item.id),
                    },
                  ]);
                }
              };

              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() =>
                    router.push(`/group/${group.id}/expense/${item.id}`)
                  }
                  onLongPress={showActions}
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    marginVertical: 6,
                    padding: 14,
                    backgroundColor: "#fff",
                    borderRadius: 12,
                    shadowColor: "#000",
                    shadowOpacity: 0.05,
                    shadowRadius: 6,
                    elevation: 2,
                  }}
                >
                  {/* Left: Expense name + owes */}
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{ fontWeight: "700", fontSize: 16, color: "#222" }}
                    >
                      {item.name}
                    </Text>
                    {owesData.map((o, i) => (
                      <Text
                        key={i}
                        style={{
                          fontSize: 13,
                          marginTop: 2,
                          color: o.type === "owe" ? "#e53935" : "#2e7d32",
                          fontWeight: "600",
                        }}
                      >
                        {o.text}
                      </Text>
                    ))}
                  </View>

                  {/* Right: Amount + Date */}
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontWeight: "600", color: "#222" }}>
                      ₹{item.amount}
                    </Text>
                    <Text style={{ color: "#999", fontSize: 12 }}>
                      {new Date(item.date).toLocaleDateString()}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            }}
            contentContainerStyle={{ paddingBottom: 140 }}
          />
        )}

        {/* Floating Add Expense Button */}
        <FAB.Group
          open={fabOpen}
          icon={fabOpen ? "close" : "plus"}
          actions={[
            {
              icon: "cash-plus",
              label: "Add Expense",
              onPress: () => setModalVisible(true),
            },
            ...(filteredExpenses.length > 0
              ? [
                  {
                    icon: "chart-bar",
                    label: "Analytics",
                    onPress: () => router.push(`/analytics?groupId=${groupId}`),
                  },
                  {
                    icon: "currency-usd",
                    label: "Settle Up",
                    onPress: () => setSettleModalVisible(true),
                  },
                ]
              : []),
          ]}
          onStateChange={({ open }) => setFabOpen(open)}
          fabStyle={{ backgroundColor: "#1779ff" }}
          visible
        />

        {/* Add Expense Modal */}
        <Modal visible={modalVisible} animationType="slide" transparent>
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.4)",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                margin: 20,
                backgroundColor: "#fff",
                borderRadius: 16,
                padding: 20,
                maxHeight: "90%",
                shadowColor: "#000",
                shadowOpacity: 0.1,
                shadowRadius: 10,
                elevation: 5,
              }}
            >
              <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: "700",
                    marginBottom: 20,
                    color: "#222",
                  }}
                >
                  Add Expense
                </Text>

                {/* Expense Name */}
                <TextInput
                  style={{
                    borderWidth: 1,
                    borderColor: "#ccc",
                    borderRadius: 12,
                    padding: 14,
                    marginTop: 12,
                    backgroundColor: "#f9f9f9",
                  }}
                  placeholder="Expense Name"
                  placeholderTextColor="#888"
                  value={expenseName}
                  onChangeText={setExpenseName}
                />

                {/* Amount */}
                <TextInput
                  style={{
                    borderWidth: 1,
                    borderColor: "#ccc",
                    borderRadius: 12,
                    padding: 14,
                    marginTop: 12,
                    backgroundColor: "#f9f9f9",
                  }}
                  placeholder="Amount"
                  placeholderTextColor="#888"
                  keyboardType="numeric"
                  value={expenseAmount}
                  onChangeText={setExpenseAmount}
                />

                {/* Category */}
                <View style={{ marginTop: 16 }}>
                  <Text
                    style={{
                      marginBottom: 8,
                      fontWeight: "600",
                      color: "#333",
                    }}
                  >
                    Category
                  </Text>

                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      padding: 10,
                      borderRadius: 12,
                      width: "70%",
                    }}
                  >
                    {selectedCategoryObj && (
                      <Ionicons
                        name={selectedCategoryObj.icon}
                        size={20}
                        color="#1779ff"
                        style={{ marginRight: 8 }}
                      />
                    )}
                    <Text style={{ color: "#333" }}>
                      {selectedCategoryObj?.name || "Select Category"}
                    </Text>
                  </View>

                  <View
                    style={{
                      borderWidth: 1,
                      borderColor: "#ccc",
                      borderRadius: 12,
                      marginTop: 8,
                      overflow: "hidden",
                    }}
                  >
                    <Picker
                      selectedValue={expenseCategory}
                      onValueChange={(itemValue) =>
                        setExpenseCategory(itemValue)
                      }
                      style={{ color: "#222" }}
                    >
                      {categories.map((c) => (
                        <Picker.Item key={c.id} label={c.name} value={c.id} />
                      ))}
                    </Picker>
                  </View>
                </View>

                {/* Paid By */}
                <Text
                  style={{ marginTop: 16, fontWeight: "600", color: "#333" }}
                >
                  Paid By
                </Text>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#ccc",
                    borderRadius: 12,
                    marginTop: 8,
                    overflow: "hidden",
                  }}
                >
                  <Picker
                    selectedValue={paidBy}
                    onValueChange={(v) => setPaidBy(v)}
                    style={{ color: "#222" }}
                  >
                    {group.members.map((m) => (
                      <Picker.Item key={m.id} label={m.name} value={m.name} />
                    ))}
                  </Picker>
                </View>

                {/* Split Percentages */}
                <Text
                  style={{ marginTop: 16, fontWeight: "600", color: "#333" }}
                >
                  Split Percentages
                </Text>
                {group.members.map((m) => (
                  <View
                    key={m.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      marginTop: 8,
                    }}
                  >
                    <Text style={{ flex: 1, color: "#333" }}>{m.name}</Text>
                    <TextInput
                      style={{
                        flex: 1,
                        borderWidth: 1,
                        borderColor: "#ccc",
                        borderRadius: 12,
                        padding: 10,
                        backgroundColor: "#f9f9f9",
                      }}
                      placeholderTextColor="#888"
                      keyboardType="numeric"
                      value={splitPercentages[m.name]?.toString()}
                      onChangeText={(v) => updateSplit(m.name, v)}
                    />
                    <Text style={{ marginLeft: 6, color: "#333" }}>%</Text>
                  </View>
                ))}

                {/* Buttons */}
                <View style={{ flexDirection: "row", marginTop: 24 }}>
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      padding: 16,
                      borderRadius: 12,
                      backgroundColor: "#ccc",
                      alignItems: "center",
                    }}
                    onPress={() => setModalVisible(false)}
                  >
                    <Text style={{ fontWeight: "600", color: "#333" }}>
                      Cancel
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{
                      flex: 1,
                      padding: 16,
                      borderRadius: 12,
                      backgroundColor: "#1779ff",
                      alignItems: "center",
                      marginLeft: 16,
                      shadowColor: "#1779ff",
                      shadowOpacity: 0.3,
                      shadowRadius: 6,
                      elevation: 3,
                    }}
                    onPress={addExpense}
                  >
                    <Text style={{ color: "#fff", fontWeight: "600" }}>
                      Add
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

        <Modal visible={settleModalVisible} animationType="slide" transparent>
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.4)",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                margin: 20,
                backgroundColor: "#fff",
                borderRadius: 16,
                padding: 20,
                maxHeight: "80%",
                shadowColor: "#000",
                shadowOpacity: 0.1,
                shadowRadius: 10,
                elevation: 5,
              }}
            >
              <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: "700",
                    marginBottom: 20,
                    color: "#222",
                  }}
                >
                  Add Settlement
                </Text>

                {/* From */}
                <Text
                  style={{ fontWeight: "600", color: "#333", marginBottom: 6 }}
                >
                  From
                </Text>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#ccc",
                    borderRadius: 12,
                    marginBottom: 12,
                    overflow: "hidden",
                    backgroundColor: "#f9f9f9",
                  }}
                >
                  <Picker
                    selectedValue={fromMember}
                    onValueChange={setFromMember}
                    style={{ color: "#222" }}
                  >
                    <Picker.Item label="Select Member" value="" />
                    {group.members.map((m) => (
                      <Picker.Item key={m.id} label={m.name} value={m.name} />
                    ))}
                  </Picker>
                </View>

                {/* To */}
                <Text
                  style={{ fontWeight: "600", color: "#333", marginBottom: 6 }}
                >
                  To
                </Text>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: "#ccc",
                    borderRadius: 12,
                    marginBottom: 12,
                    overflow: "hidden",
                    backgroundColor: "#f9f9f9",
                  }}
                >
                  <Picker
                    selectedValue={toMember}
                    onValueChange={setToMember}
                    style={{ color: "#222" }}
                  >
                    <Picker.Item label="Select Member" value="" />
                    {group.members.map((m) => (
                      <Picker.Item key={m.id} label={m.name} value={m.name} />
                    ))}
                  </Picker>
                </View>

                {/* Amount */}
                <Text
                  style={{ fontWeight: "600", color: "#333", marginBottom: 6 }}
                >
                  Amount
                </Text>
                <TextInput
                  style={{
                    borderWidth: 1,
                    borderColor: "#ccc",
                    borderRadius: 12,
                    padding: 14,
                    marginBottom: 20,
                    backgroundColor: "#f9f9f9",
                  }}
                  placeholderTextColor="#888"
                  placeholder="Amount"
                  keyboardType="numeric"
                  value={settleAmount}
                  onChangeText={setSettleAmount}
                />

                {/* Buttons */}
                <View style={{ flexDirection: "row", marginTop: 10 }}>
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      padding: 16,
                      borderRadius: 12,
                      backgroundColor: "#ccc",
                      alignItems: "center",
                      marginRight: 8,
                    }}
                    onPress={() => setSettleModalVisible(false)}
                  >
                    <Text style={{ fontWeight: "600", color: "#333" }}>
                      Cancel
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{
                      flex: 1,
                      padding: 16,
                      borderRadius: 12,
                      backgroundColor: "#1779ff",
                      alignItems: "center",
                      marginLeft: 8,
                      shadowColor: "#1779ff",
                      shadowOpacity: 0.3,
                      shadowRadius: 6,
                      elevation: 3,
                    }}
                    onPress={addSettlement}
                  >
                    <Text style={{ color: "#fff", fontWeight: "600" }}>
                      Add
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    </Provider>
  );
}
