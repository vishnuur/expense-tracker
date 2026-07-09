import CoinDropLoader from "@/components/CoinDropLoader";
import SelectedUserChips from "@/components/groups/SelectedUserChips";
import UserSearchSelect from "@/components/groups/UserSearchSelect";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { searchUsers } from "@/hooks/useUserSearch";
import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
  where,
} from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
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
import { categories as DEFAULT_CATEGORIES } from "../../../constants/categories";
import { auth, db } from "../../../firebaseConfig";
import { addCategoryKeyword } from "../../../utils/groupCategories";
import { confirmGroupDeletionForMe, undoGroupDeletion } from "../../../utils/groupDeletion";
import { guessCategoryFromTitle } from "../../../utils/guessCategory";
import { notifyOtherMembers } from "../../../utils/notifyMembers";
import GroupMembers from "../../GroupMembersAccordian";

// Defaults the Add Expense modal's "Paid By" to whichever member is the
// logged-in user, falling back to the first member if they're not found
// (e.g. a stale/shared group document).
const defaultPayerName = (members) =>
  members.find((m) => m.uid === auth.currentUser?.uid)?.name ??
  members[0]?.name ??
  "";

export default function GroupHistory() {
  const params = useLocalSearchParams();
  const { groupId } = params;
  const router = useRouter();

  const navigation = useNavigation();
  const { colors } = useAppTheme();
  const [group, setGroup] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  // Categories are per-group (see settings.js); groups created before this
  // feature existed (or that haven't opened Settings yet) have no
  // `categories` field, so fall back to the app defaults.
  const categories = group?.categories || DEFAULT_CATEGORIES;

  // Expense modal state
  const [expenseName, setExpenseName] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseCategory, setExpenseCategory] = useState(DEFAULT_CATEGORIES[0].id);
  // Tracks whether the user has manually picked a category themselves, so
  // the keyword-based auto-suggestion (below) stops overriding their choice.
  const [categoryManuallySet, setCategoryManuallySet] = useState(false);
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

  // All of the user's groups (not just this one) so the Add Expense modal's
  // Group dropdown can target a different group than the one you're viewing
  // — needed for expenses opened via the SMS-detected notification flow.
  const [allGroups, setAllGroups] = useState([]);
  const [selectedExpenseGroupId, setSelectedExpenseGroupId] = useState(null);
  const hasPrefilledFromNotification = useRef(false);

  // Add member modal state
  const [addMemberModalVisible, setAddMemberModalVisible] = useState(false);
  const [memberSearchText, setMemberSearchText] = useState("");
  const [memberSearchResults, setMemberSearchResults] = useState([]);
  const [selectedNewMembers, setSelectedNewMembers] = useState([]);

  // "Remember this title" checkbox on the Add Expense modal
  const [rememberTitle, setRememberTitle] = useState(false);

  // Set right before an action of ours causes the group doc to actually be
  // hard-deleted, so the "doc no longer exists" listener below doesn't pop
  // a redundant "Group deleted" alert on top of the one we already showed.
  const selfRemovedGroup = useRef(false);

  // Lets the Add Member search results auto-scroll into view
  const addMemberScrollRef = useRef(null);

  const handleUndoDelete = async () => {
    try {
      await undoGroupDeletion(group);
    } catch (err) {
      console.log("Failed to undo group deletion", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't undo the deletion. Please try again."
      );
    }
  };

  const handleConfirmDeleteForMe = async () => {
    try {
      selfRemovedGroup.current = true;
      await confirmGroupDeletionForMe(group.id);
      router.replace("/");
    } catch (err) {
      selfRemovedGroup.current = false;
      console.log("Failed to confirm group deletion", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't remove the group. Please try again."
      );
    }
  };

  useEffect(() => {
    if (group) {
      navigation.setOptions({
        title: group.title,
        headerShown: true,
        headerTitle: () => (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {group.icon && (
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: group.icon.bg,
                  justifyContent: "center",
                  alignItems: "center",
                  marginRight: 8,
                }}
              >
                <Ionicons name={group.icon.name} size={15} color={group.icon.color} />
              </View>
            )}
            <Text
              style={{ fontSize: 18, fontWeight: "700", color: colors.text }}
              numberOfLines={1}
            >
              {group.title}
            </Text>
          </View>
        ),
        headerRight: () => (
          <TouchableOpacity
            onPress={() => router.push(`/group/${groupId}/settings`)}
            style={{ padding: 8 }}
          >
            <Ionicons name="settings-outline" size={22} color={colors.text} />
          </TouchableOpacity>
        ),
      });
      if (group.members.length > 0) setPaidBy(defaultPayerName(group.members));
      // default split equally
      const defaultSplit = {};
      group.members.forEach(
        (m) => (defaultSplit[m.name] = 100 / group.members.length)
      );
      setSplitPercentages(defaultSplit);
    }
  }, [group, colors]);

  // Default the Add Expense modal's Group dropdown to the group this screen
  // is showing. Only runs once per load — doesn't fight the user's own
  // dropdown selection afterwards.
  useEffect(() => {
    if (group && !selectedExpenseGroupId) {
      setSelectedExpenseGroupId(group.id);
    }
  }, [group, selectedExpenseGroupId]);

  // If the user switches the Group dropdown to a group other than the one
  // already loaded above, re-derive Paid By / split defaults from that
  // group's members instead (the effect above already covers the "current
  // group" case, so skip re-doing it here).
  useEffect(() => {
    if (!selectedExpenseGroupId || selectedExpenseGroupId === group?.id) return;

    const targetGroup = allGroups.find((g) => g.id === selectedExpenseGroupId);
    if (!targetGroup?.members?.length) return;

    setPaidBy(defaultPayerName(targetGroup.members));
    const defaultSplit = {};
    targetGroup.members.forEach(
      (m) => (defaultSplit[m.name] = 100 / targetGroup.members.length)
    );
    setSplitPercentages(defaultSplit);
  }, [selectedExpenseGroupId, allGroups, group?.id]);

  // Auto-open + prefill the Add Expense modal when arriving here from the
  // SMS-detected-expense notification (see sms/ExpenseNavigation.ts for the
  // route shape). Guarded to run only once so it doesn't reopen on every
  // re-render or when navigating back to this screen later.
  useEffect(() => {
    if (hasPrefilledFromNotification.current) return;
    if (!group || params.openAddExpense !== "1") return;

    hasPrefilledFromNotification.current = true;
    if (params.prefillTitle) setExpenseName(String(params.prefillTitle));
    if (params.prefillAmount) setExpenseAmount(String(params.prefillAmount));
    setModalVisible(true);
  }, [group, params.openAddExpense, params.prefillTitle, params.prefillAmount]);

  // Suggest a category from the expense title (e.g. "Swiggy" -> Ordering In)
  // as the user types or when a title arrives prefilled from a notification.
  // Only for new expenses, and only until the user picks a category
  // themselves — see the Category Picker's onValueChange below.
  useEffect(() => {
    if (editingExpenseId || categoryManuallySet) return;

    const guessed = guessCategoryFromTitle(expenseName, categories);
    if (guessed) setExpenseCategory(guessed);
  }, [expenseName, editingExpenseId, categoryManuallySet, categories]);

  // Member search for "Add Member"
  useEffect(() => {
    const q = memberSearchText.trim().toLowerCase();
    if (q.length < 2) return setMemberSearchResults([]);

    let active = true;
    searchUsers(q).then((users) => {
      if (!active) return;
      const existingIds = new Set((group?.memberIds || []));
      setMemberSearchResults(
        users.filter((u) => !existingIds.has(u.uid))
      );
    });

    return () => {
      active = false;
    };
  }, [memberSearchText, group?.memberIds]);

  const addMembers = async () => {
    if (!group || selectedNewMembers.length === 0) return;

    const newMembers = selectedNewMembers.map((u) => ({
      uid: u.uid,
      name: u.name || u.email?.split("@")[0],
      role: "member",
    }));

    try {
      // arrayUnion appends atomically, so two members being added by
      // different people at the same moment can't clobber each other the
      // way a full-array overwrite would.
      await updateDoc(doc(db, "groups", group.id), {
        members: arrayUnion(...newMembers),
        memberIds: arrayUnion(...newMembers.map((m) => m.uid)),
      });
    } catch (err) {
      console.log("Failed to add members", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't add the member(s). Please check your connection and try again."
      );
      return;
    }

    setSelectedNewMembers([]);
    setMemberSearchText("");
    setMemberSearchResults([]);
    setAddMemberModalVisible(false);
  };

  const filteredExpenses = (group?.expenses || [])
    .filter(
      (e) => selectedMonth === "all" || e.date.slice(0, 7) === selectedMonth
    )
    .sort((a, b) => new Date(b.date) - new Date(a.date)); // latest first

  const filteredSettlements = (group?.settlements || []).filter(
    (s) => selectedMonth === "all" || s.date.slice(0, 7) === selectedMonth
  );

  const activityFeed = [
    ...filteredExpenses.map((e) => ({ ...e, activityType: "expense" })),
    ...filteredSettlements.map((s) => ({ ...s, activityType: "settlement" })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  // All of the current user's groups, for the Add Expense modal's Group
  // dropdown (defaults to the group open in this screen — see below).
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const q = query(
      collection(db, "groups"),
      where("memberIds", "array-contains", uid)
    );

    const unsub = onSnapshot(q, (snap) => {
      setAllGroups(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!groupId) return;

    const unsub = onSnapshot(doc(db, "groups", groupId), (snap) => {
      if (snap.exists()) {
        setGroup({ id: snap.id, ...snap.data() });
      } else if (!selfRemovedGroup.current) {
        Alert.alert("Group deleted", "This group no longer exists.");
        router.replace("/");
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

    // Editing always targets the current group (no group-switching mid-edit,
    // the dropdown is hidden in that case); new expenses go to whichever
    // group is selected in the dropdown.
    const targetGroupId = editingExpenseId
      ? group.id
      : selectedExpenseGroupId || group.id;
    const isCurrentGroup = targetGroupId === group.id;

    const newExpense = {
      id: editingExpenseId ? editingExpenseId : uuid.v4(),
      name: expenseName,
      amount: parseFloat(expenseAmount),
      category: expenseCategory,
      paidBy,
      split: { ...splitPercentages },
      date: new Date().toISOString(),
    };

    try {
      if (editingExpenseId) {
        // Edits always target the current group. Use a transaction instead
        // of a full-array overwrite so a concurrent add/delete by someone
        // else in the same group can't be silently clobbered.
        await runTransaction(db, async (tx) => {
          const ref = doc(db, "groups", group.id);
          const snap = await tx.get(ref);
          const data = snap.data() || {};
          const updated = (data.expenses || []).map((e) =>
            e.id === editingExpenseId ? newExpense : e
          );
          tx.update(ref, { expenses: updated });
        });
      } else {
        // New expenses are appended atomically via arrayUnion — safe even
        // if another member adds an expense to the same group at the same
        // instant, unlike a read-then-overwrite of the whole array.
        await updateDoc(doc(db, "groups", targetGroupId), {
          expenses: arrayUnion(newExpense),
        });

        const targetGroupData = isCurrentGroup
          ? group
          : (await getDoc(doc(db, "groups", targetGroupId))).data() || {};

        notifyOtherMembers(
          targetGroupData.members,
          "New expense added",
          `${paidBy} added ₹${newExpense.amount} for "${newExpense.name}" in ${targetGroupData.title}`,
          { groupId: targetGroupId, expenseId: newExpense.id }
        );

        // "Remember this title" — teaches the category to auto-select next
        // time. Best-effort: shouldn't block the expense save if it fails.
        if (rememberTitle) {
          addCategoryKeyword(targetGroupId, expenseCategory, expenseName).catch(
            (err) => console.log("Failed to remember keyword", err)
          );
        }
      }
    } catch (err) {
      console.log("Failed to save expense", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't save the expense. Please check your connection and try again."
      );
      return;
    }

    // reset modal
    setExpenseName("");
    setExpenseAmount("");
    setExpenseCategory(categories[0]?.id);
    setPaidBy(defaultPayerName(group.members));
    const defaultSplit = {};
    group.members.forEach(
      (m) => (defaultSplit[m.name] = 100 / group.members.length)
    );
    setSplitPercentages(defaultSplit);
    setEditingExpenseId(null);
    setSelectedExpenseGroupId(group.id);
    setCategoryManuallySet(false);
    setRememberTitle(false);
    setModalVisible(false);
  };

  const addSettlement = async () => {
    if (!fromMember || !toMember || !settleAmount || isNaN(settleAmount)) {
      Alert.alert(
        "Invalid input",
        "Please select members and enter a valid amount"
      );
      return;
    }
    if (fromMember === toMember) {
      Alert.alert("Invalid input", "From and To members cannot be the same");
      return;
    }

    const newSettlement = {
      id: uuid.v4(),
      from: fromMember,
      to: toMember,
      amount: parseFloat(settleAmount),
      date: new Date().toISOString(),
    };

    try {
      // Appended atomically — safe even if another settlement or expense
      // is written to the same group at the same time.
      await updateDoc(doc(db, "groups", group.id), {
        settlements: arrayUnion(newSettlement),
      });

      notifyOtherMembers(
        group.members,
        "Settlement recorded",
        `${fromMember} settled ₹${newSettlement.amount.toFixed(2)} with ${toMember} in ${group.title}`,
        { groupId: group.id, type: "settlement" }
      );
    } catch (err) {
      console.log("Failed to save settlement", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't save the settlement. Please check your connection and try again."
      );
      return;
    }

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
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, "groups", group.id);
        const snap = await tx.get(ref);
        const data = snap.data() || {};
        const updated = (data.expenses || []).filter((e) => e.id !== expenseId);
        tx.update(ref, { expenses: updated });
      });
    } catch (err) {
      console.log("Failed to delete expense", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't delete the expense. Please check your connection and try again."
      );
    }
  };

  const selectedCategoryObj = categories.find((c) => c.id === expenseCategory);

  const getSimplifiedBalances = () => {
    const balances = calculateBalances();
    if (!currentUserName) return [];

    const results = [];

    Object.entries(balances).forEach(([member, amt]) => {
      if (member === currentUserName || Math.abs(amt) < 0.005) return;

      if (amt > 0) {
        // member is a net lender overall, so you owe them
        results.push({ label: `You owe ${member}`, amount: amt, type: "owe" });
      } else {
        // member is a net borrower overall, so they owe you
        results.push({
          label: `${member} owes you`,
          amount: Math.abs(amt),
          type: "lent",
        });
      }
    });

    return results;
  };

  if (!group) return <CoinDropLoader />;

  const simplifiedBalances = getSimplifiedBalances();
  const allSameType =
    simplifiedBalances.length > 0 &&
    simplifiedBalances.every((b) => b.type === simplifiedBalances[0].type);
  const netType = simplifiedBalances.length === 0 ? null : allSameType ? simplifiedBalances[0].type : "mixed";
  const balanceCardBg =
    netType === "owe" ? colors.dangerBg : netType === "lent" ? colors.successBg : colors.card;
  const balanceAccentColor =
    netType === "owe" ? colors.danger : netType === "lent" ? colors.success : colors.subtext;

  const rawBalances = calculateBalances();

  return (
    <Provider>
      <View style={{ flex: 1, padding: 16, backgroundColor: colors.background }}>
        {/* Pending deletion banner — shown to every member except the one
            who deleted it (they're auto-confirmed, see utils/groupDeletion.ts) */}
        {group.pendingDeletion &&
          !group.pendingDeletion.confirmedBy?.includes(auth.currentUser?.uid) && (
            <View
              style={{
                backgroundColor: colors.pendingBg,
                borderRadius: 16,
                padding: 16,
                marginBottom: 16,
                borderWidth: 1,
                borderColor: colors.pendingBorder,
              }}
            >
              <Text style={{ fontWeight: "700", color: colors.danger, marginBottom: 6 }}>
                {group.pendingDeletion.deletedByName} deleted this group
              </Text>
              <Text style={{ color: colors.subtext, fontSize: 13, marginBottom: 12 }}>
                Undo to keep it, or delete it for yourself too.
              </Text>
              <View style={{ flexDirection: "row" }}>
                <TouchableOpacity
                  onPress={handleUndoDelete}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 10,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    marginRight: 8,
                  }}
                >
                  <Text style={{ color: "#fff", fontWeight: "700" }}>Undo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleConfirmDeleteForMe}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 10,
                    backgroundColor: colors.card,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: colors.danger,
                  }}
                >
                  <Text style={{ color: colors.danger, fontWeight: "700" }}>
                    Delete for me
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

        {/* Members */}
        <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>
          Members
        </Text>
        <GroupMembers
          members={group.members}
          currentUid={auth.currentUser?.uid}
          balances={rawBalances}
          onAddMember={() => setAddMemberModalVisible(true)}
        />

        {/* Balances */}
        <View
          style={{
            marginTop: 16,
            padding: 20,
            backgroundColor: balanceCardBg,
            borderRadius: 20,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                color: colors.subtext,
                fontSize: 13,
                fontWeight: "600",
                marginBottom: 8,
              }}
            >
              Balances
            </Text>
            {simplifiedBalances.length === 0 ? (
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>
                All settled up
              </Text>
            ) : simplifiedBalances.length === 1 ? (
              <>
                <Text
                  style={{
                    color: simplifiedBalances[0].type === "owe" ? colors.danger : colors.success,
                    fontWeight: "700",
                    fontSize: 16,
                  }}
                >
                  {simplifiedBalances[0].label}
                </Text>
                <Text
                  style={{
                    color: simplifiedBalances[0].type === "owe" ? colors.danger : colors.success,
                    fontWeight: "800",
                    fontSize: 32,
                    marginTop: 4,
                  }}
                >
                  ₹{simplifiedBalances[0].amount.toFixed(2)}
                </Text>
              </>
            ) : (
              simplifiedBalances.map((b, idx) => (
                <Text
                  key={idx}
                  style={{
                    color: b.type === "owe" ? colors.danger : colors.success,
                    marginBottom: idx < simplifiedBalances.length - 1 ? 6 : 0,
                    fontWeight: "600",
                    fontSize: 15,
                  }}
                >
                  {b.label} ₹{b.amount.toFixed(2)}
                </Text>
              ))
            )}
          </View>

          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: colors.card,
              justifyContent: "center",
              alignItems: "center",
              marginLeft: 12,
            }}
          >
            <Ionicons name="wallet" size={30} color={balanceAccentColor} />
          </View>
        </View>

        {/* Month Selector */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
            marginTop: 24,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>All Expenses</Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.card,
              borderRadius: 999,
              paddingLeft: 14,
              borderWidth: 1,
              borderColor: colors.border,
              overflow: "hidden",
            }}
          >
            <Ionicons name="filter" size={16} color={colors.primary} />
            <Picker
              selectedValue={selectedMonth}
              onValueChange={(val) => setSelectedMonth(val)}
              dropdownIconColor={colors.text}
              style={{
                width: 140,
                height: 50,
                color: colors.text,
              }}
            >
              <Picker.Item label="All" value="all" />
              {[
                ...new Set(
                  [...group.expenses, ...(group.settlements || [])].map((e) =>
                    e.date.slice(0, 7)
                  )
                ),
              ].map((month) => (
                <Picker.Item
                  key={month}
                  label={new Date(month + "-01").toLocaleString(undefined, {
                    month: "long",
                    year: "numeric",
                  })}
                  value={month}
                />
              ))}
            </Picker>
          </View>
        </View>

        {/* Activity List */}
        {group.expenses.length === 0 && (group.settlements || []).length === 0 ? (
          <Text style={{ marginTop: 20, textAlign: "center", color: colors.subtext }}>
            No expenses yet.
          </Text>
        ) : (
          <FlatList
            data={activityFeed}
            keyExtractor={(item) => `${item.activityType}-${item.id}`}
            removeClippedSubviews={false}
            renderItem={({ item }) => {
              if (item.activityType === "settlement") {
                return (
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginVertical: 6,
                      padding: 14,
                      backgroundColor: colors.successBg,
                      borderRadius: 12,
                      borderLeftWidth: 4,
                      borderLeftColor: colors.success,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        flex: 1,
                      }}
                    >
                      <Ionicons
                        name="swap-horizontal"
                        size={18}
                        color={colors.success}
                        style={{ marginRight: 8 }}
                      />
                      <Text
                        style={{
                          color: colors.success,
                          fontWeight: "600",
                          fontSize: 13,
                        }}
                      >
                        {item.from} settled ₹{Number(item.amount).toFixed(2)}{" "}
                        to {item.to}
                      </Text>
                    </View>
                    <Text style={{ color: colors.subtext, fontSize: 12 }}>
                      {new Date(item.date).toLocaleDateString()}
                    </Text>
                  </View>
                );
              }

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

              const itemCategoryObj =
                categories.find((c) => c.id === item.category) ||
                categories[0];

              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() =>
                    router.push(`/group/${group.id}/expense/${item.id}`)
                  }
                  onLongPress={showActions}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    marginVertical: 6,
                    padding: 14,
                    backgroundColor: colors.card,
                    borderRadius: 12,
                    shadowColor: "#000",
                    shadowOpacity: 0.05,
                    shadowRadius: 6,
                    elevation: 2,
                  }}
                >
                  {/* Category icon */}
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: itemCategoryObj.bg,
                      justifyContent: "center",
                      alignItems: "center",
                      marginRight: 14,
                    }}
                  >
                    <Ionicons
                      name={itemCategoryObj.icon}
                      size={22}
                      color={itemCategoryObj.color}
                    />
                  </View>

                  {/* Middle: Expense name + owes */}
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{ fontWeight: "700", fontSize: 16, color: colors.text }}
                    >
                      {item.name}
                    </Text>
                    {owesData.map((o, i) => (
                      <Text
                        key={i}
                        style={{
                          fontSize: 13,
                          marginTop: 2,
                          color: o.type === "owe" ? colors.danger : colors.success,
                          fontWeight: "600",
                        }}
                      >
                        {o.text}
                      </Text>
                    ))}
                  </View>

                  {/* Amount + Date */}
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontWeight: "600", color: colors.text }}>
                      ₹{item.amount}
                    </Text>
                    <Text style={{ color: colors.subtext, fontSize: 12 }}>
                      {new Date(item.date).toLocaleDateString()}
                    </Text>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.subtext}
                    style={{ marginLeft: 8 }}
                  />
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
          fabStyle={{ backgroundColor: colors.primary }}
          visible
        />

        {/* Add Expense Modal */}
        <Modal visible={modalVisible} animationType="slide" transparent>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.overlay,
              justifyContent: "center",
            }}
          >
            <View
              style={{
                margin: 20,
                backgroundColor: colors.card,
                borderRadius: 16,
                padding: 20,
                maxHeight: "90%",
                shadowColor: "#000",
                shadowOpacity: 0.1,
                shadowRadius: 10,
                elevation: 5,
              }}
            >
              <Text
                style={{
                  fontSize: 22,
                  fontWeight: "700",
                  marginBottom: 20,
                  color: colors.text,
                }}
              >
                Add Expense
              </Text>

              <ScrollView contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
                {/* Group — only shown for new expenses; editing always
                    stays within the current group */}
                {!editingExpenseId && (
                  <>
                    <Text
                      style={{ fontWeight: "600", color: colors.text }}
                    >
                      Group
                    </Text>
                    <View
                      style={{
                        borderWidth: 1,
                        borderColor: colors.inputBorder,
                        borderRadius: 12,
                        marginTop: 8,
                        overflow: "hidden",
                        backgroundColor: colors.inputBackground,
                      }}
                    >
                      <Picker
                        selectedValue={selectedExpenseGroupId}
                        onValueChange={(v) => setSelectedExpenseGroupId(v)}
                        dropdownIconColor={colors.text}
                        style={{ color: colors.text }}
                      >
                        {allGroups.map((g) => (
                          <Picker.Item key={g.id} label={g.title} value={g.id} />
                        ))}
                      </Picker>
                    </View>
                  </>
                )}

                {/* Expense Name */}
                <TextInput
                  style={{
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 12,
                    padding: 14,
                    marginTop: 12,
                    backgroundColor: colors.inputBackground,
                    color: colors.text,
                  }}
                  placeholder="Expense Name"
                  placeholderTextColor={colors.placeholder}
                  value={expenseName}
                  onChangeText={setExpenseName}
                />

                {/* Amount */}
                <TextInput
                  style={{
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 12,
                    padding: 14,
                    marginTop: 12,
                    backgroundColor: colors.inputBackground,
                    color: colors.text,
                  }}
                  placeholder="Amount"
                  placeholderTextColor={colors.placeholder}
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
                      color: colors.text,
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
                        color={colors.primary}
                        style={{ marginRight: 8 }}
                      />
                    )}
                    <Text style={{ color: colors.text }}>
                      {selectedCategoryObj?.name || "Select Category"}
                    </Text>
                  </View>

                  <View
                    style={{
                      borderWidth: 1,
                      borderColor: colors.inputBorder,
                      borderRadius: 12,
                      marginTop: 8,
                      overflow: "hidden",
                      backgroundColor: colors.inputBackground,
                    }}
                  >
                    <Picker
                      selectedValue={expenseCategory}
                      onValueChange={(itemValue) => {
                        setExpenseCategory(itemValue);
                        setCategoryManuallySet(true);
                      }}
                      dropdownIconColor={colors.text}
                      style={{ color: colors.text }}
                    >
                      {categories.map((c) => (
                        <Picker.Item key={c.id} label={c.name} value={c.id} />
                      ))}
                    </Picker>
                  </View>

                  {/* Remember this title — only relevant for new expenses */}
                  {!editingExpenseId && (
                    <TouchableOpacity
                      onPress={() => setRememberTitle(!rememberTitle)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        marginTop: 12,
                      }}
                    >
                      <View
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 5,
                          borderWidth: 1.5,
                          borderColor: rememberTitle ? colors.primary : colors.inputBorder,
                          backgroundColor: rememberTitle ? colors.primary : "transparent",
                          justifyContent: "center",
                          alignItems: "center",
                          marginRight: 8,
                        }}
                      >
                        {rememberTitle && (
                          <Ionicons name="checkmark" size={14} color="#fff" />
                        )}
                      </View>
                      <Text style={{ color: colors.text, fontSize: 13, flex: 1 }}>
                        Remember this title for this category
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Paid By */}
                <Text
                  style={{ marginTop: 16, fontWeight: "600", color: colors.text }}
                >
                  Paid By
                </Text>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 12,
                    marginTop: 8,
                    overflow: "hidden",
                    backgroundColor: colors.inputBackground,
                  }}
                >
                  <Picker
                    selectedValue={paidBy}
                    onValueChange={(v) => setPaidBy(v)}
                    dropdownIconColor={colors.text}
                    style={{ color: colors.text }}
                  >
                    {group.members.map((m) => (
                      <Picker.Item key={m.id} label={m.name} value={m.name} />
                    ))}
                  </Picker>
                </View>

                {/* Split Percentages */}
                <Text
                  style={{ marginTop: 16, fontWeight: "600", color: colors.text }}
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
                    <Text style={{ flex: 1, color: colors.text }}>{m.name}</Text>
                    <TextInput
                      style={{
                        flex: 1,
                        borderWidth: 1,
                        borderColor: colors.inputBorder,
                        borderRadius: 12,
                        padding: 10,
                        backgroundColor: colors.inputBackground,
                        color: colors.text,
                      }}
                      placeholderTextColor={colors.placeholder}
                      keyboardType="numeric"
                      value={splitPercentages[m.name]?.toString()}
                      onChangeText={(v) => updateSplit(m.name, v)}
                    />
                    <Text style={{ marginLeft: 6, color: colors.text }}>%</Text>
                  </View>
                ))}
              </ScrollView>

              {/* Buttons — fixed outside the ScrollView so they're always
                  reachable without scrolling */}
              <View style={{ flexDirection: "row", marginTop: 16 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: colors.chipBg,
                    alignItems: "center",
                  }}
                  onPress={() => {
                    setModalVisible(false);
                    setSelectedExpenseGroupId(group.id);
                    setCategoryManuallySet(false);
                    setRememberTitle(false);
                  }}
                >
                  <Text style={{ fontWeight: "600", color: colors.text }}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    marginLeft: 16,
                    shadowColor: colors.primary,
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
            </View>
          </View>
        </Modal>

        <Modal visible={settleModalVisible} animationType="slide" transparent>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.overlay,
              justifyContent: "center",
            }}
          >
            <View
              style={{
                margin: 20,
                backgroundColor: colors.card,
                borderRadius: 16,
                padding: 20,
                maxHeight: "80%",
                shadowColor: "#000",
                shadowOpacity: 0.1,
                shadowRadius: 10,
                elevation: 5,
              }}
            >
              <Text
                style={{
                  fontSize: 22,
                  fontWeight: "700",
                  marginBottom: 20,
                  color: colors.text,
                }}
              >
                Add Settlement
              </Text>

              <ScrollView contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
                {/* From */}
                <Text
                  style={{ fontWeight: "600", color: colors.text, marginBottom: 6 }}
                >
                  From
                </Text>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 12,
                    marginBottom: 12,
                    overflow: "hidden",
                    backgroundColor: colors.inputBackground,
                  }}
                >
                  <Picker
                    selectedValue={fromMember}
                    onValueChange={setFromMember}
                    dropdownIconColor={colors.text}
                    style={{ color: colors.text }}
                  >
                    <Picker.Item label="Select Member" value="" />
                    {group.members.map((m) => (
                      <Picker.Item key={m.id} label={m.name} value={m.name} />
                    ))}
                  </Picker>
                </View>

                {/* To */}
                <Text
                  style={{ fontWeight: "600", color: colors.text, marginBottom: 6 }}
                >
                  To
                </Text>
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 12,
                    marginBottom: 12,
                    overflow: "hidden",
                    backgroundColor: colors.inputBackground,
                  }}
                >
                  <Picker
                    selectedValue={toMember}
                    onValueChange={setToMember}
                    dropdownIconColor={colors.text}
                    style={{ color: colors.text }}
                  >
                    <Picker.Item label="Select Member" value="" />
                    {group.members.map((m) => (
                      <Picker.Item key={m.id} label={m.name} value={m.name} />
                    ))}
                  </Picker>
                </View>

                {/* Amount */}
                <Text
                  style={{ fontWeight: "600", color: colors.text, marginBottom: 6 }}
                >
                  Amount
                </Text>
                <TextInput
                  style={{
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 12,
                    padding: 14,
                    marginBottom: 20,
                    backgroundColor: colors.inputBackground,
                    color: colors.text,
                  }}
                  placeholderTextColor={colors.placeholder}
                  placeholder="Amount"
                  keyboardType="numeric"
                  value={settleAmount}
                  onChangeText={setSettleAmount}
                />
              </ScrollView>

              {/* Buttons — fixed outside the ScrollView */}
              <View style={{ flexDirection: "row", marginTop: 10 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: colors.chipBg,
                    alignItems: "center",
                    marginRight: 8,
                  }}
                  onPress={() => setSettleModalVisible(false)}
                >
                  <Text style={{ fontWeight: "600", color: colors.text }}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    marginLeft: 8,
                    shadowColor: colors.primary,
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
            </View>
          </View>
        </Modal>

        {/* Add Member Modal */}
        <Modal visible={addMemberModalVisible} animationType="slide" transparent>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.overlay,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: "92%",
                backgroundColor: colors.card,
                borderRadius: 20,
                padding: 20,
                maxHeight: "85%",
                shadowColor: "#000",
                shadowOpacity: 0.15,
                shadowRadius: 12,
                elevation: 8,
              }}
            >
              <Text
                style={{
                  fontSize: 22,
                  fontWeight: "700",
                  marginBottom: 20,
                  color: colors.text,
                }}
              >
                Add Member
              </Text>

              <ScrollView
                ref={addMemberScrollRef}
                contentContainerStyle={{ paddingBottom: 8 }}
                keyboardShouldPersistTaps="handled"
              >
                <SelectedUserChips
                  users={selectedNewMembers}
                  setUsers={setSelectedNewMembers}
                />

                <UserSearchSelect
                  searchText={memberSearchText}
                  setSearchText={setMemberSearchText}
                  results={memberSearchResults}
                  selectedUsers={selectedNewMembers}
                  setSelectedUsers={setSelectedNewMembers}
                  scrollViewRef={addMemberScrollRef}
                />
              </ScrollView>

              {/* Buttons — fixed outside the ScrollView */}
              <View style={{ flexDirection: "row", marginTop: 20 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: colors.chipBg,
                    alignItems: "center",
                    marginRight: 8,
                  }}
                  onPress={() => {
                    setAddMemberModalVisible(false);
                    setSelectedNewMembers([]);
                    setMemberSearchText("");
                  }}
                >
                  <Text style={{ fontWeight: "600", color: colors.text }}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: colors.primary,
                    alignItems: "center",
                    marginLeft: 8,
                  }}
                  onPress={addMembers}
                >
                  <Text style={{ color: "#fff", fontWeight: "600" }}>
                    Add
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </Provider>
  );
}
