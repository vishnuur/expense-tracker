import AmountRangeSlider from "@/components/AmountRangeSlider";
import CoinDropLoader from "@/components/CoinDropLoader";
import SelectedUserChips from "@/components/groups/SelectedUserChips";
import UserSearchSelect from "@/components/groups/UserSearchSelect";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { useGroups } from "@/hooks/useGroups";
import { searchUsers } from "@/hooks/useUserSearch";
import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import {
  arrayUnion,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  updateDoc,
} from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import {
  ActionSheetIOS,
  Alert,
  Animated,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import ConfettiCannon from "react-native-confetti-cannon";
import { FAB, Provider } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import uuid from "react-native-uuid";
import { categories as DEFAULT_CATEGORIES } from "../../../constants/categories";
import { auth, db } from "../../../firebaseConfig";
import { getBestEffortExpenseLocation } from "../../../utils/expenseLocation";
import { addCategoryKeyword } from "../../../utils/groupCategories";
import { confirmGroupDeletionForMe, undoGroupDeletion } from "../../../utils/groupDeletion";
import { guessCategoryFromTitle } from "../../../utils/guessCategory";
import { notifyOtherMembers } from "../../../utils/notifyMembers";
import GroupMembers from "../../GroupMembersAccordian";
import { markNotificationExpenseAdded } from "../../../sms/NotificationStore";

// Defaults the Add Expense modal's "Paid By" to whichever member is the
// logged-in user, falling back to the first member if they're not found
// (e.g. a stale/shared group document).
// Upper bound of the "Amount Range" filter slider — a range with max at this
// value is treated as "no upper bound" (matches ₹5000+ shown in the UI).
const AMOUNT_FILTER_MAX = 5000;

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
  const [transactionTab, setTransactionTab] = useState("expense"); // "expense" | "settlement"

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
  // "By Amount" / "By Shares" are alternate ways to fill in the same split
  // — only whichever one is active gets converted to percentages (the
  // storage format) on save, see addExpense(). Kept as separate maps so
  // switching between tabs doesn't lose what you typed in the other one.
  const [splitMethod, setSplitMethod] = useState("percentage"); // "percentage" | "amount" | "shares"
  const [splitAmounts, setSplitAmounts] = useState({}); // { memberName: amount }
  const [splitShares, setSplitShares] = useState({}); // { memberName: shares }
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState("all"); // "all" or "2025-10"

  // All Expenses search + filter (search box, filter bottom sheet)
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [amountRange, setAmountRange] = useState({ min: 0, max: AMOUNT_FILTER_MAX });
  // Drives the search box's expand/collapse animation — kept mounted at all
  // times (rather than conditionally rendered) so it can animate open/closed
  // instead of just popping in.
  const searchAnim = useRef(new Animated.Value(0)).current;
  const searchInputRef = useRef(null);

  useEffect(() => {
    Animated.timing(searchAnim, {
      toValue: searchExpanded ? 1 : 0,
      duration: 220,
      useNativeDriver: false, // animating height/margin, not opacity/transform
    }).start();

    if (searchExpanded) {
      const t = setTimeout(() => searchInputRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [searchExpanded, searchAnim]);

  const [settleModalVisible, setSettleModalVisible] = useState(false);
  const [fromMember, setFromMember] = useState("");
  const [toMember, setToMember] = useState("");
  const [settleAmount, setSettleAmount] = useState("");
  const [showConfetti, setShowConfetti] = useState(false);
  const [balancesExpanded, setBalancesExpanded] = useState(false);
  const { width: windowWidth } = useWindowDimensions();

  // All of the user's groups (not just this one) so the Add Transaction
  // modal's Group dropdowns can target a different group than the one
  // you're viewing — needed for transactions opened via the SMS-detected
  // notification flow. Shared with Home/Groups tab (see hooks/useGroups.ts)
  // so this list can't drift out of sync with what those screens show.
  const { groups: allGroups } = useGroups();
  const [selectedExpenseGroupId, setSelectedExpenseGroupId] = useState(null);
  const [selectedSettlementGroupId, setSelectedSettlementGroupId] = useState(null);
  const hasPrefilledFromNotification = useRef(false);
  const hasOpenedAddMemberFromParam = useRef(false);
  const hasOpenedSettleFromParam = useRef(false);

  // When arriving here from a notification tap, this group was never
  // actually chosen by the user (the Add Transaction modal's own Group
  // picker is how they pick it) — so we hide this screen's own content
  // behind the modal and, once the modal is dismissed, send them to Home
  // instead of stranding them on this group's page.
  const notificationFlowActive = params.openAddExpense === "1";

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
      // Native header is disabled (see headerShown: false below) in favor of
      // a custom header rendered inside our own SafeAreaView — the native
      // header doesn't reserve space for the status bar under Android
      // edge-to-edge, so it drew flush against it.
      navigation.setOptions({ headerShown: false });
      if (group.members.length > 0) setPaidBy(defaultPayerName(group.members));
      // default split equally
      const defaultSplit = {};
      group.members.forEach(
        (m) => (defaultSplit[m.name] = 100 / group.members.length)
      );
      setSplitPercentages(defaultSplit);
    }
  }, [group, colors, navigation]);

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
    // The member set changed, so any By Amount/By Shares entries typed for
    // the previous group no longer apply — clear them and let the tabs
    // re-default to an equal split next time they're opened.
    setSplitAmounts({});
    setSplitShares({});
  }, [selectedExpenseGroupId, allGroups, group?.id]);

  // Same defaulting as the Expense dropdown above, for the Settlement tab's
  // own Group dropdown.
  useEffect(() => {
    if (group && !selectedSettlementGroupId) {
      setSelectedSettlementGroupId(group.id);
    }
  }, [group, selectedSettlementGroupId]);

  // If the user switches the Settlement tab's Group dropdown away from the
  // loaded group, the previously-picked From/To names may not exist as
  // members of the new group — reset them instead of letting a stale name
  // through to addSettlement().
  useEffect(() => {
    if (!selectedSettlementGroupId || selectedSettlementGroupId === group?.id)
      return;

    const targetGroup = allGroups.find((g) => g.id === selectedSettlementGroupId);
    if (!targetGroup?.members?.length) return;

    const uid = auth.currentUser?.uid;
    const meInTargetGroup = targetGroup.members.find((m) => m.uid === uid)?.name;
    setFromMember(meInTargetGroup || "");
    setToMember("");
  }, [selectedSettlementGroupId, allGroups, group?.id]);

  // Auto-open + prefill the Add Expense modal when arriving here from the
  // SMS-detected-expense notification (see sms/ExpenseNavigation.ts for the
  // route shape). Guarded to run only once so it doesn't reopen on every
  // re-render or when navigating back to this screen later.
  useEffect(() => {
    if (hasPrefilledFromNotification.current) return;
    if (!group || params.openAddExpense !== "1") return;

    hasPrefilledFromNotification.current = true;
    if (params.prefillTitle) setExpenseName(String(params.prefillTitle));
    if (params.prefillAmount) {
      setExpenseAmount(String(params.prefillAmount));
      // Kept in sync so switching to the Settlement tab doesn't lose the
      // amount parsed from the message.
      setSettleAmount(String(params.prefillAmount));
    }
    setFromMember(currentUserName || "");
    setTransactionTab("expense");
    setModalVisible(true);
  }, [group, params.openAddExpense, params.prefillTitle, params.prefillAmount]);

  // Auto-open the Add Member modal when arriving here from the Members page
  // (app/group/[groupId]/members.js) — that page has no modal state of its
  // own, so it hands off via a query param instead of duplicating this UI.
  useEffect(() => {
    if (hasOpenedAddMemberFromParam.current) return;
    if (!group || params.openAddMember !== "1") return;

    hasOpenedAddMemberFromParam.current = true;
    setAddMemberModalVisible(true);
  }, [group, params.openAddMember]);

  // Auto-open + prefill the Settle Up modal when arriving here from the
  // Members page's per-member "Settle Up" action. Direction follows the
  // same sign convention as getSimplifiedBalances: a positive balance for
  // that member means the current user owes them.
  useEffect(() => {
    if (hasOpenedSettleFromParam.current) return;
    if (!group || !params.settleWith) return;

    hasOpenedSettleFromParam.current = true;
    const targetName = String(params.settleWith);
    const amt = calculateBalances()[targetName] || 0;

    if (amt > 0.005) {
      setFromMember(currentUserName || "");
      setToMember(targetName);
      setSettleAmount(amt.toFixed(2));
    } else if (amt < -0.005) {
      setFromMember(targetName);
      setToMember(currentUserName || "");
      setSettleAmount((-amt).toFixed(2));
    }
    setSettleModalVisible(true);
  }, [group, params.settleWith]);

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

  const isAmountRangeFiltered =
    amountRange.min > 0 || amountRange.max < AMOUNT_FILTER_MAX;
  const activeFilterCount = [
    selectedMonth !== "all",
    categoryFilter !== "all",
    isAmountRangeFiltered,
  ].filter(Boolean).length;
  const trimmedSearch = searchQuery.trim().toLowerCase();
  const hasActiveFilters = activeFilterCount > 0 || trimmedSearch.length > 0;

  const inAmountRange = (amount) =>
    amount >= amountRange.min &&
    (amountRange.max >= AMOUNT_FILTER_MAX || amount <= amountRange.max);

  const filteredExpenses = (group?.expenses || [])
    .filter((e) => selectedMonth === "all" || e.date.slice(0, 7) === selectedMonth)
    .filter((e) => categoryFilter === "all" || e.category === categoryFilter)
    .filter((e) => inAmountRange(e.amount))
    .filter((e) => {
      if (!trimmedSearch) return true;
      const categoryName = (
        categories.find((c) => c.id === e.category)?.name || ""
      ).toLowerCase();
      return (
        e.name.toLowerCase().includes(trimmedSearch) ||
        categoryName.includes(trimmedSearch) ||
        String(e.amount).includes(trimmedSearch)
      );
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date)); // latest first

  const filteredExpensesTotal = filteredExpenses.reduce(
    (sum, e) => sum + e.amount,
    0
  );

  const filteredSettlements = (group?.settlements || [])
    .filter((s) => selectedMonth === "all" || s.date.slice(0, 7) === selectedMonth)
    // Settlements aren't categorized, so a category filter hides them —
    // otherwise "Category: Grocery" would still show unrelated settle-ups.
    .filter(() => categoryFilter === "all")
    .filter((s) => inAmountRange(s.amount))
    .filter((s) => {
      if (!trimmedSearch) return true;
      return (
        s.from.toLowerCase().includes(trimmedSearch) ||
        s.to.toLowerCase().includes(trimmedSearch) ||
        String(s.amount).includes(trimmedSearch)
      );
    });

  const activityFeed = [
    ...filteredExpenses.map((e) => ({ ...e, activityType: "expense" })),
    ...filteredSettlements.map((s) => ({ ...s, activityType: "settlement" })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  const clearAllFilters = () => {
    setSelectedMonth("all");
    setCategoryFilter("all");
    setAmountRange({ min: 0, max: AMOUNT_FILTER_MAX });
    setSearchQuery("");
  };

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
  }, [groupId, router]);

  // Shared by both a successful save and Cancel — the modal used to leave
  // stale expenseName/expenseAmount/etc. behind on Cancel, only clearing
  // them after a successful Add.
  const resetExpenseModal = () => {
    setExpenseName("");
    setExpenseAmount("");
    setExpenseCategory(categories[0]?.id);
    setPaidBy(defaultPayerName(group.members));
    const defaultSplit = {};
    group.members.forEach(
      (m) => (defaultSplit[m.name] = 100 / group.members.length)
    );
    setSplitPercentages(defaultSplit);
    setSplitMethod("percentage");
    setSplitAmounts({});
    setSplitShares({});
    setEditingExpenseId(null);
    setSelectedExpenseGroupId(group.id);
    setSelectedSettlementGroupId(group.id);
    setCategoryManuallySet(false);
    setRememberTitle(false);
  };

  // Closes the Add Transaction modal. If it was opened from a notification
  // tap, this screen was only ever a vehicle for the modal, so navigate to
  // Home instead of leaving the user sitting on this group's page.
  const finishTransactionModal = () => {
    if (notificationFlowActive) {
      router.replace("/");
      return;
    }
    setModalVisible(false);
  };

  const addExpense = async () => {
    if (!expenseName.trim() || !expenseAmount || isNaN(expenseAmount)) {
      Alert.alert("Invalid input", "Please enter a valid name and amount.");
      return;
    }

    // Validate whichever split method is active, then convert it to
    // percentages — the storage format every other screen (balances,
    // expense detail, edit) already expects.
    let finalSplitPercentages = splitPercentages;

    if (splitMethod === "percentage") {
      const sum = Object.values(splitPercentages).reduce(
        (a, b) => a + Number(b),
        0
      );
      if (Math.round(sum) !== 100) {
        Alert.alert("Invalid split", "Sum of split percentages must be 100.");
        return;
      }
    } else if (splitMethod === "amount") {
      const total = parseFloat(expenseAmount);
      const amountSum = Object.values(splitAmounts).reduce(
        (a, b) => a + (Number(b) || 0),
        0
      );
      if (Math.abs(amountSum - total) > 0.01) {
        Alert.alert(
          "Invalid split",
          `Amounts must add up to ₹${total.toFixed(2)}.`
        );
        return;
      }
      finalSplitPercentages = Object.fromEntries(
        Object.entries(splitAmounts).map(([name, amt]) => [
          name,
          total > 0 ? ((Number(amt) || 0) / total) * 100 : 0,
        ])
      );
    } else if (splitMethod === "shares") {
      const shareSum = Object.values(splitShares).reduce(
        (a, b) => a + (Number(b) || 0),
        0
      );
      if (shareSum <= 0) {
        Alert.alert("Invalid split", "Enter at least one share.");
        return;
      }
      finalSplitPercentages = Object.fromEntries(
        Object.entries(splitShares).map(([name, shares]) => [
          name,
          ((Number(shares) || 0) / shareSum) * 100,
        ])
      );
    }

    // Editing always targets the current group (no group-switching mid-edit,
    // the dropdown is hidden in that case); new expenses go to whichever
    // group is selected in the dropdown.
    const targetGroupId = editingExpenseId
      ? group.id
      : selectedExpenseGroupId || group.id;
    const isCurrentGroup = targetGroupId === group.id;

    // Edits keep whatever location the expense already had (re-fetching
    // makes no sense — the edit isn't happening where the expense was
    // originally made). New expenses get a best-effort location, which is
    // silently skipped if permission isn't granted or no fix arrives in
    // time — see utils/expenseLocation.js.
    const location = editingExpenseId
      ? group.expenses?.find((e) => e.id === editingExpenseId)?.location
      : await getBestEffortExpenseLocation();

    // Tracks whether this expense was typed in by hand or came from a
    // tapped SMS notification, for display on the expense detail screen.
    // Edits carry over the original expense's source rather than
    // re-deriving it — editing isn't a new origin.
    const source = editingExpenseId
      ? group.expenses?.find((e) => e.id === editingExpenseId)?.source
      : params.notificationId
      ? "sms"
      : "manual";

    const newExpense = {
      id: editingExpenseId ? editingExpenseId : uuid.v4(),
      name: expenseName,
      amount: parseFloat(expenseAmount),
      category: expenseCategory,
      paidBy,
      split: { ...finalSplitPercentages },
      date: new Date().toISOString(),
      ...(location ? { location } : {}),
      ...(source ? { source } : {}),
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
        // When this came from a notification, always remember the original
        // SMS-parsed title rather than whatever's currently in the title
        // box — the user may have edited it before saving, but future
        // matching notifications will still carry the original merchant
        // name, not the edit.
        if (rememberTitle) {
          const keywordSource =
            notificationFlowActive && params.prefillTitle
              ? String(params.prefillTitle)
              : expenseName;
          addCategoryKeyword(targetGroupId, expenseCategory, keywordSource).catch(
            (err) => console.log("Failed to remember keyword", err)
          );
        }

        // Tag the SMS-detected notification (if this expense came from one)
        // as already added, so re-tapping it from the notification list
        // triggers the "already added" confirmation instead of silently
        // duplicating it.
        if (params.notificationId) {
          markNotificationExpenseAdded(
            String(params.notificationId),
            targetGroupId
          ).catch((err) => console.log("Failed to mark notification added", err));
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

    resetExpenseModal();
    finishTransactionModal();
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

    // Defaults to the current group for the standalone Settle Up modal
    // (which has no Group dropdown of its own); the Settlement tab of the
    // unified Add Transaction modal lets this point at a different group.
    const targetGroupId = selectedSettlementGroupId || group.id;
    const isCurrentGroup = targetGroupId === group.id;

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
      await updateDoc(doc(db, "groups", targetGroupId), {
        settlements: arrayUnion(newSettlement),
      });

      const targetGroupData = isCurrentGroup
        ? group
        : (await getDoc(doc(db, "groups", targetGroupId))).data() || {};

      // Only the two people involved in the settlement need to know —
      // unlike a new expense, it doesn't change anyone else's balance.
      notifyOtherMembers(
        (targetGroupData.members || []).filter(
          (m) => m.name === fromMember || m.name === toMember
        ),
        "Settlement recorded",
        `${fromMember} settled ₹${newSettlement.amount.toFixed(2)} with ${toMember} in ${targetGroupData.title}`,
        { groupId: targetGroupId, type: "settlement" }
      );
    } catch (err) {
      console.log("Failed to save settlement", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't save the settlement. Please check your connection and try again."
      );
      return;
    }

    // reset modal — shared by the standalone Settle Up modal and the
    // Settlement tab of the unified Add Transaction modal, so close both.
    setFromMember("");
    setToMember("");
    setSettleAmount("");
    setSelectedSettlementGroupId(group.id);
    setSettleModalVisible(false);
    finishTransactionModal();
    setTransactionTab("expense");
    setShowConfetti(true);
  };

  // update split percentage for member — caps input at 2 decimal places by
  // simply ignoring keystrokes that would exceed it.
  const updateSplit = (memberName, value) => {
    if (!/^\d*\.?\d{0,2}$/.test(value)) return;
    const updated = { ...splitPercentages, [memberName]: Number(value) };
    setSplitPercentages(updated);
  };

  const updateSplitAmount = (memberName, value) => {
    if (!/^\d*\.?\d{0,2}$/.test(value)) return;
    setSplitAmounts({ ...splitAmounts, [memberName]: value });
  };

  const updateSplitShare = (memberName, value) => {
    if (!/^\d*\.?\d{0,2}$/.test(value)) return;
    setSplitShares({ ...splitShares, [memberName]: value });
  };

  // Fills in an equal split the first time a By Amount/By Shares tab is
  // opened for the current members — mirrors the equal-percentage default
  // the modal already opens with, without discarding edits if the user
  // switches back and forth between tabs.
  const selectSplitMethod = (method) => {
    setSplitMethod(method);

    if (method === "amount" && Object.keys(splitAmounts).length === 0) {
      const total = parseFloat(expenseAmount) || 0;
      const equal = group.members.length ? total / group.members.length : 0;
      const defaults = {};
      group.members.forEach((m) => (defaults[m.name] = equal.toFixed(2)));
      setSplitAmounts(defaults);
    }

    if (method === "shares" && Object.keys(splitShares).length === 0) {
      const defaults = {};
      group.members.forEach((m) => (defaults[m.name] = "1"));
      setSplitShares(defaults);
    }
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

    // Step 2: Apply all expenses. A member added to the group after an
    // expense was recorded has no entry in that expense's `split` map —
    // default to 0 rather than letting `amount * undefined` produce NaN,
    // which would otherwise poison that member's balance for good (NaN
    // propagates through every later +=/-=, and NaN > 0 is always false,
    // so it also silently flips "you owe them" into "they owe you").
    group.expenses.forEach((exp) => {
      const { amount, paidBy, split } = exp;
      group.members.forEach((m) => {
        if (m.name !== paidBy) {
          const pct = Number(split?.[m.name]) || 0;
          balances[m.name] -= (amount * pct) / 100;
          balances[paidBy] += (amount * pct) / 100;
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
  const splitSum = Object.values(splitPercentages).reduce(
    (a, b) => a + Number(b),
    0
  );
  const splitAmountSum = Object.values(splitAmounts).reduce(
    (a, b) => a + (Number(b) || 0),
    0
  );
  const splitShareSum = Object.values(splitShares).reduce(
    (a, b) => a + (Number(b) || 0),
    0
  );
  // Which group the Settlement tab's From/To pickers and addSettlement()
  // should use — the group selected in its own dropdown, falling back to
  // the group this screen is showing.
  const settlementTargetGroup =
    allGroups.find((g) => g.id === selectedSettlementGroupId) || group;
  const fieldIconBoxStyle = {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primaryTint,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  };

  const getSimplifiedBalances = () => {
    const balances = calculateBalances();
    if (!currentUserName) return [];

    const results = [];

    Object.entries(balances).forEach(([member, amt]) => {
      if (member === currentUserName || Math.abs(amt) < 0.005) return;

      if (amt > 0) {
        // member is a net lender overall, so you owe them
        results.push({ label: `You owe ${member}`, amount: amt, type: "owe", member });
      } else {
        // member is a net borrower overall, so they owe you
        results.push({
          label: `${member} owes you`,
          amount: Math.abs(amt),
          type: "lent",
          member,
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

  const oweEntries = simplifiedBalances.filter((b) => b.type === "owe");
  const lentEntries = simplifiedBalances.filter((b) => b.type === "lent");
  const totalYouOwe = oweEntries.reduce((sum, b) => sum + b.amount, 0);
  const totalYoureOwed = lentEntries.reduce((sum, b) => sum + b.amount, 0);
  const netBalance = totalYoureOwed - totalYouOwe;

  // Whole-group spend for the current calendar month — independent of the
  // "All Expenses" month filter below, which the user may have changed to
  // look at a different month.
  const thisMonthKey = new Date().toISOString().slice(0, 7);
  const totalExpenseThisMonth = (group?.expenses || [])
    .filter((e) => e.date.slice(0, 7) === thisMonthKey)
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const openSettleUp = () => {
    setFromMember(currentUserName || "");
    if (oweEntries.length === 1) {
      setToMember(oweEntries[0].member);
      setSettleAmount(oweEntries[0].amount.toFixed(2));
    }
    setSettleModalVisible(true);
  };

  return (
    <Provider>
      <SafeAreaView
        style={{ flex: 1, backgroundColor: colors.background }}
        edges={["top"]}
      >
        {/* Custom header — replaces the native stack header (see
            headerShown: false above). Hidden while the Add Transaction
            modal is showing for a notification tap — see
            notificationFlowActive above. */}
        {!notificationFlowActive && <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: 4,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={{ padding: 4, marginRight: 8 }}
            >
              <Ionicons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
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
              style={{ fontSize: 18, fontWeight: "700", color: colors.text, flexShrink: 1 }}
              numberOfLines={1}
            >
              {group.title}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TouchableOpacity
              onPress={() => router.push(`/analytics?groupId=${groupId}`)}
              style={{ padding: 8 }}
            >
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: "#F3E8FF",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Ionicons name="bar-chart" size={17} color="#8e44ad" />
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push(`/group/${groupId}/settings`)}
              style={{ padding: 8 }}
            >
              <Ionicons name="settings-outline" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>}

      <View style={{ flex: 1, padding: 16 }}>
        {/* This group's own content (balances, expense list, FAB) is
            hidden while the Add Transaction modal is showing for a
            notification tap — the user never chose to open this group,
            the modal's own Group picker handles that. */}
        {!notificationFlowActive && <>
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
        <GroupMembers
          members={group.members}
          onPress={() => router.push(`/group/${groupId}/members`)}
        />

        {/* Balances overview */}
        <View style={{ marginTop: 16 }}>
          <TouchableOpacity
            onPress={() => setBalancesExpanded(!balancesExpanded)}
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>
              Balances overview
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={{ color: colors.primary, fontWeight: "600", fontSize: 13 }}>
                View details
              </Text>
              <Ionicons
                name={balancesExpanded ? "chevron-up" : "chevron-forward"}
                size={16}
                color={colors.primary}
                style={{ marginLeft: 2 }}
              />
            </View>
          </TouchableOpacity>

          <View style={{ flexDirection: "row" }}>
            <View
              style={{
                flex: 1,
                backgroundColor: colors.dangerBg,
                borderRadius: 16,
                padding: 14,
                marginRight: 8,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <Text style={{ color: colors.subtext, fontSize: 12, fontWeight: "600" }}>
                  You owe
                </Text>
                <Ionicons name="trending-up" size={14} color={colors.danger} />
              </View>
              <Text style={{ color: colors.danger, fontWeight: "800", fontSize: 18, marginTop: 6 }}>
                ₹{totalYouOwe.toFixed(2)}
              </Text>
            </View>

            <View
              style={{
                flex: 1,
                backgroundColor: colors.successBg,
                borderRadius: 16,
                padding: 14,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <Text style={{ color: colors.subtext, fontSize: 12, fontWeight: "600" }}>
                  You&rsquo;re owed
                </Text>
                <Ionicons name="trending-down" size={14} color={colors.success} />
              </View>
              <Text style={{ color: colors.success, fontWeight: "800", fontSize: 18, marginTop: 6 }}>
                ₹{totalYoureOwed.toFixed(2)}
              </Text>
            </View>
          </View>

          {balancesExpanded && (
            <>
              <View style={{ flexDirection: "row", marginTop: 8 }}>
                <View
                  style={{
                    flex: 1,
                    backgroundColor: colors.primaryTint,
                    borderRadius: 16,
                    padding: 14,
                    marginRight: 8,
                  }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <Text style={{ color: colors.subtext, fontSize: 12, fontWeight: "600" }}>
                      Net balance
                    </Text>
                    <Ionicons name="wallet" size={14} color={colors.primary} />
                  </View>
                  <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 18, marginTop: 6 }}>
                    {netBalance < 0 ? "-" : ""}₹{Math.abs(netBalance).toFixed(2)}
                  </Text>
                </View>

                <View
                  style={{
                    flex: 1,
                    backgroundColor: colors.chipBg,
                    borderRadius: 16,
                    padding: 14,
                  }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <Text style={{ color: colors.subtext, fontSize: 12, fontWeight: "600" }}>
                      This month
                    </Text>
                    <Ionicons name="calendar-outline" size={14} color={colors.text} />
                  </View>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 18, marginTop: 6 }}>
                    ₹{totalExpenseThisMonth.toFixed(2)}
                  </Text>
                </View>
              </View>

              <View
                style={{
                  marginTop: 10,
                  padding: 16,
                  backgroundColor: balanceCardBg,
                  borderRadius: 16,
                }}
              >
                {simplifiedBalances.length === 0 ? (
                  <Text style={{ color: colors.text, fontSize: 15, fontWeight: "600" }}>
                    All settled up
                  </Text>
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
            </>
          )}
        </View>

        {/* Settle Up — shown to every member, not just whoever currently
            owes someone; openSettleUp still prefills From/To/Amount when
            there's exactly one person the current user owes. */}
        <TouchableOpacity
          onPress={openSettleUp}
          style={{
            marginTop: 12,
            padding: 14,
            borderRadius: 14,
            backgroundColor: colors.success,
            alignItems: "center",
            flexDirection: "row",
            justifyContent: "center",
          }}
        >
          <Ionicons name="checkmark-done" size={18} color="#fff" style={{ marginRight: 8 }} />
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>
            Settle Up
          </Text>
        </TouchableOpacity>

        {/* All Expenses header: search + filter */}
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

          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TouchableOpacity
              onPress={() => {
                setSearchExpanded((v) => {
                  if (v) setSearchQuery("");
                  return !v;
                });
              }}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                justifyContent: "center",
                alignItems: "center",
                marginRight: 10,
              }}
            >
              <Ionicons
                name={searchExpanded ? "search" : "search-outline"}
                size={18}
                color={searchExpanded ? colors.primary : colors.text}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setFilterModalVisible(true)}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Ionicons name="filter" size={18} color={colors.primary} />
              {activeFilterCount > 0 && (
                <View
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -4,
                    minWidth: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: colors.success,
                    justifyContent: "center",
                    alignItems: "center",
                    paddingHorizontal: 3,
                  }}
                >
                  <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>
                    {activeFilterCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <Animated.View
          style={{
            height: searchAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 52] }),
            marginBottom: searchAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 16] }),
            opacity: searchAnim,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.inputBackground,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.inputBorder,
              paddingHorizontal: 12,
            }}
          >
            <Ionicons name="search" size={16} color={colors.placeholder} style={{ marginRight: 8 }} />
            <TextInput
              ref={searchInputRef}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search expenses..."
              placeholderTextColor={colors.placeholder}
              style={{ flex: 1, paddingVertical: 12, color: colors.text }}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color={colors.placeholder} />
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>

        {hasActiveFilters && (
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              backgroundColor: colors.card,
              borderRadius: 12,
              padding: 14,
              marginBottom: 16,
            }}
          >
            <View>
              <Text style={{ color: colors.subtext, fontSize: 12 }}>Total (Filtered)</Text>
              <Text style={{ color: colors.success, fontSize: 18, fontWeight: "700" }}>
                ₹{filteredExpensesTotal.toFixed(2)}
              </Text>
            </View>
            <TouchableOpacity onPress={clearAllFilters}>
              <Text style={{ color: colors.primary, fontWeight: "600" }}>Clear filters</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Activity List */}
        {group.expenses.length === 0 && (group.settlements || []).length === 0 ? (
          <Text style={{ marginTop: 20, textAlign: "center", color: colors.subtext }}>
            No expenses yet.
          </Text>
        ) : activityFeed.length === 0 ? (
          <Text style={{ marginTop: 20, textAlign: "center", color: colors.subtext }}>
            No expenses match your search or filters.
          </Text>
        ) : (
          <FlatList
            data={activityFeed}
            keyExtractor={(item) => `${item.activityType}-${item.id}`}
            removeClippedSubviews={false}
            renderItem={({ item }) => {
              if (item.activityType === "settlement") {
                return (
                  <TouchableOpacity
                    onPress={() =>
                      router.push(`/group/${group.id}/settlement/${item.id}`)
                    }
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
                    <Text style={{ color: colors.subtext, fontSize: 12, marginRight: 4 }}>
                      {new Date(item.date).toLocaleDateString()}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.success} />
                  </TouchableOpacity>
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
                        setSplitMethod("percentage");
                        setSplitAmounts({});
                        setSplitShares({});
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
                        setSplitMethod("percentage");
                        setSplitAmounts({});
                        setSplitShares({});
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

        {/* Floating Add Expense Button — opens the Add Expense modal
            directly. Settle Up isn't a separate action here anymore, it's
            the Settlement tab inside the same modal, and Analytics moved
            to the graph icon in the header above. */}
        <FAB
          icon="plus"
          onPress={() => {
            setTransactionTab("expense");
            setFromMember(currentUserName || "");
            setModalVisible(true);
          }}
          style={{
            position: "absolute",
            right: 16,
            bottom: 16,
            backgroundColor: colors.primary,
          }}
        />
        </>}

        {/* Filter Expenses bottom sheet — Month / Category / Amount Range.
            Each control applies live; "Apply Filters" just closes the sheet. */}
        <Modal
          visible={filterModalVisible}
          animationType="slide"
          transparent
          onRequestClose={() => setFilterModalVisible(false)}
        >
          <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" }}>
            <TouchableOpacity
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
              activeOpacity={1}
              onPress={() => setFilterModalVisible(false)}
            />
            <View
              style={{
                backgroundColor: colors.card,
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                padding: 20,
                paddingBottom: 32,
              }}
            >
              <View
                style={{
                  alignSelf: "center",
                  width: 40,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: colors.border,
                  marginBottom: 16,
                }}
              />

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 20,
                }}
              >
                <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>
                  Filter Expenses
                </Text>
                <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                  <Ionicons name="close" size={22} color={colors.subtext} />
                </TouchableOpacity>
              </View>

              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                Month
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: colors.inputBackground,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: colors.inputBorder,
                  paddingLeft: 12,
                  marginBottom: 18,
                  overflow: "hidden",
                }}
              >
                <Ionicons name="calendar-outline" size={16} color={colors.subtext} />
                <Picker
                  selectedValue={selectedMonth}
                  onValueChange={(val) => setSelectedMonth(val)}
                  dropdownIconColor={colors.text}
                  style={{ flex: 1, color: colors.text }}
                >
                  <Picker.Item label="All Months" value="all" />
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

              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                Category
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: colors.inputBackground,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: colors.inputBorder,
                  paddingLeft: 12,
                  marginBottom: 18,
                  overflow: "hidden",
                }}
              >
                <Ionicons name="grid-outline" size={16} color={colors.subtext} />
                <Picker
                  selectedValue={categoryFilter}
                  onValueChange={(val) => setCategoryFilter(val)}
                  dropdownIconColor={colors.text}
                  style={{ flex: 1, color: colors.text }}
                >
                  <Picker.Item label="All Categories" value="all" />
                  {categories.map((c) => (
                    <Picker.Item key={c.id} label={c.name} value={c.id} />
                  ))}
                </Picker>
              </View>

              <Text style={{ fontSize: 14, fontWeight: "600", color: colors.text, marginBottom: 14 }}>
                Amount Range
              </Text>
              <AmountRangeSlider
                min={0}
                max={AMOUNT_FILTER_MAX}
                step={50}
                value={amountRange}
                onChange={setAmountRange}
              />

              <TouchableOpacity
                onPress={() => setFilterModalVisible(false)}
                style={{
                  marginTop: 26,
                  backgroundColor: colors.success,
                  borderRadius: 14,
                  padding: 16,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>
                  Apply Filters
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Add Transaction Modal — unifies the old Add Expense modal with a
            Settlement tab, replacing the FAB's separate "Settle Up" action.
            The standalone Settle Up button (below Balances) and the Members
            page's per-member Settle Up action intentionally still use the
            older, separate Add Settlement modal below. */}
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
                  marginBottom: editingExpenseId ? 20 : 12,
                  color: colors.text,
                }}
              >
                {editingExpenseId ? "Edit Expense" : "Add Transaction"}
              </Text>

              {!editingExpenseId && (
                <>
                  <View
                    style={{
                      flexDirection: "row",
                      backgroundColor: colors.chipBg,
                      borderRadius: 12,
                      padding: 4,
                      marginBottom: 10,
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => setTransactionTab("expense")}
                      style={{
                        flex: 1,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        paddingVertical: 10,
                        borderRadius: 10,
                        backgroundColor:
                          transactionTab === "expense" ? colors.card : "transparent",
                        borderWidth: transactionTab === "expense" ? 1 : 0,
                        borderColor: colors.primary,
                      }}
                    >
                      <Ionicons
                        name="wallet"
                        size={16}
                        color={transactionTab === "expense" ? colors.primary : colors.subtext}
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        style={{
                          fontWeight: "700",
                          color: transactionTab === "expense" ? colors.primary : colors.subtext,
                        }}
                      >
                        Expense
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => setTransactionTab("settlement")}
                      style={{
                        flex: 1,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        paddingVertical: 10,
                        borderRadius: 10,
                        marginLeft: 4,
                        backgroundColor:
                          transactionTab === "settlement" ? colors.card : "transparent",
                        borderWidth: transactionTab === "settlement" ? 1 : 0,
                        borderColor: colors.primary,
                      }}
                    >
                      <Ionicons
                        name="swap-horizontal"
                        size={16}
                        color={transactionTab === "settlement" ? colors.primary : colors.subtext}
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        style={{
                          fontWeight: "700",
                          color: transactionTab === "settlement" ? colors.primary : colors.subtext,
                        }}
                      >
                        Settlement
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={{ color: colors.subtext, fontSize: 13, marginBottom: 16 }}>
                    {transactionTab === "expense"
                      ? "Add a new expense that will be split with your group."
                      : "Record a payment made between two members to settle a balance."}
                  </Text>
                </>
              )}

              {transactionTab === "settlement" && !editingExpenseId ? (
                <>
                  <ScrollView
                contentContainerStyle={{ paddingBottom: 8 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                    {/* Group — settlements belong to a group, and the
                        group loaded on this screen may not be the one the
                        user actually meant (e.g. arriving via a
                        notification tap). */}
                    <Text style={{ fontWeight: "600", color: colors.text, marginBottom: 6 }}>
                      Group
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
                      <View style={fieldIconBoxStyle}>
                        <Ionicons name="people-outline" size={18} color={colors.primary} />
                      </View>
                      <View
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderColor: colors.inputBorder,
                          borderRadius: 12,
                          overflow: "hidden",
                          backgroundColor: colors.inputBackground,
                        }}
                      >
                        <Picker
                          selectedValue={selectedSettlementGroupId}
                          onValueChange={(v) => setSelectedSettlementGroupId(v)}
                          dropdownIconColor={colors.text}
                          style={{ color: colors.text }}
                        >
                          {allGroups.map((g) => (
                            <Picker.Item key={g.id} label={g.title} value={g.id} />
                          ))}
                        </Picker>
                      </View>
                    </View>

                    {/* From */}
                    <Text style={{ fontWeight: "600", color: colors.text, marginBottom: 6 }}>
                      From
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
                      <View style={fieldIconBoxStyle}>
                        <Ionicons name="person-outline" size={18} color={colors.primary} />
                      </View>
                      <View
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderColor: colors.inputBorder,
                          borderRadius: 12,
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
                          {settlementTargetGroup.members.map((m) => (
                            <Picker.Item key={m.id} label={m.name} value={m.name} />
                          ))}
                        </Picker>
                      </View>
                    </View>

                    {/* To */}
                    <Text style={{ fontWeight: "600", color: colors.text, marginBottom: 6 }}>
                      To
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
                      <View style={fieldIconBoxStyle}>
                        <Ionicons name="person-outline" size={18} color={colors.primary} />
                      </View>
                      <View
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderColor: colors.inputBorder,
                          borderRadius: 12,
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
                          {settlementTargetGroup.members.map((m) => (
                            <Picker.Item key={m.id} label={m.name} value={m.name} />
                          ))}
                        </Picker>
                      </View>
                    </View>

                    {/* Amount */}
                    <Text style={{ fontWeight: "600", color: colors.text, marginBottom: 6 }}>
                      Amount
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 20 }}>
                      <View style={fieldIconBoxStyle}>
                        <Ionicons name="cash-outline" size={18} color={colors.primary} />
                      </View>
                      <TextInput
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderColor: colors.inputBorder,
                          borderRadius: 12,
                          padding: 14,
                          backgroundColor: colors.inputBackground,
                          color: colors.text,
                        }}
                        placeholderTextColor={colors.placeholder}
                        placeholder="0.00"
                        keyboardType="numeric"
                        value={settleAmount}
                        onChangeText={setSettleAmount}
                      />
                    </View>
                  </ScrollView>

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
                        setFromMember("");
                        setToMember("");
                        setSettleAmount("");
                        setSelectedSettlementGroupId(group.id);
                        finishTransactionModal();
                        setTransactionTab("expense");
                      }}
                    >
                      <Text style={{ fontWeight: "600", color: colors.text }}>Cancel</Text>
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
                      onPress={addSettlement}
                    >
                      <Text style={{ color: "#fff", fontWeight: "600" }}>Add Settlement</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
              <>
              <ScrollView
                contentContainerStyle={{ paddingBottom: 8 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* Group — only shown for new expenses; editing always
                    stays within the current group */}
                {!editingExpenseId && (
                  <>
                    <Text
                      style={{ fontWeight: "600", color: colors.text }}
                    >
                      Group
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
                      <View style={fieldIconBoxStyle}>
                        <Ionicons name="people-outline" size={18} color={colors.primary} />
                      </View>
                      <View
                        style={{
                          flex: 1,
                          borderWidth: 1,
                          borderColor: colors.inputBorder,
                          borderRadius: 12,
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
                    </View>
                  </>
                )}

                {/* Expense Name */}
                <Text style={{ fontWeight: "600", color: colors.text, marginTop: 12 }}>
                  Expense Name
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
                  <View style={fieldIconBoxStyle}>
                    <Ionicons name="pricetag-outline" size={18} color={colors.primary} />
                  </View>
                  <TextInput
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderColor: colors.inputBorder,
                      borderRadius: 12,
                      padding: 14,
                      backgroundColor: colors.inputBackground,
                      color: colors.text,
                    }}
                    placeholder="Enter expense name"
                    placeholderTextColor={colors.placeholder}
                    value={expenseName}
                    onChangeText={setExpenseName}
                  />
                </View>

                {/* Amount */}
                <Text style={{ fontWeight: "600", color: colors.text, marginTop: 12 }}>
                  Amount
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
                  <View style={fieldIconBoxStyle}>
                    <Ionicons name="cash-outline" size={18} color={colors.primary} />
                  </View>
                  <TextInput
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderColor: colors.inputBorder,
                      borderRadius: 12,
                      padding: 14,
                      backgroundColor: colors.inputBackground,
                      color: colors.text,
                    }}
                    placeholder="0.00"
                    placeholderTextColor={colors.placeholder}
                    keyboardType="numeric"
                    value={expenseAmount}
                    onChangeText={setExpenseAmount}
                  />
                </View>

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
                <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
                  <View style={fieldIconBoxStyle}>
                    <Ionicons name="person-outline" size={18} color={colors.primary} />
                  </View>
                  <View
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderColor: colors.inputBorder,
                      borderRadius: 12,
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
                </View>

                {/* Split Method */}
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 16,
                    padding: 12,
                    marginTop: 16,
                  }}
                >
                  <Text style={{ fontWeight: "700", color: colors.text, marginBottom: 10 }}>
                    Split Method
                  </Text>
                  <View style={{ flexDirection: "row" }}>
                    {[
                      { key: "percentage", label: "By Percentage" },
                      { key: "amount", label: "By Amount" },
                      { key: "shares", label: "By Shares" },
                    ].map((opt, idx) => {
                      const active = splitMethod === opt.key;
                      return (
                        <TouchableOpacity
                          key={opt.key}
                          onPress={() => selectSplitMethod(opt.key)}
                          style={{
                            flex: 1,
                            marginLeft: idx > 0 ? 8 : 0,
                            alignItems: "center",
                            paddingVertical: 12,
                            borderRadius: 12,
                            borderWidth: active ? 1.5 : 1,
                            borderColor: active ? colors.primary : colors.inputBorder,
                            backgroundColor: active ? colors.primaryTint : "transparent",
                          }}
                        >
                          {opt.key === "shares" ? (
                            <Ionicons
                              name="people-outline"
                              size={20}
                              color={active ? colors.primary : colors.subtext}
                            />
                          ) : (
                            <View
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: opt.key === "amount" ? 11 : 0,
                                borderWidth: opt.key === "amount" ? 1.5 : 0,
                                borderColor: colors.primary,
                                justifyContent: "center",
                                alignItems: "center",
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: opt.key === "amount" ? 11 : 18,
                                  fontWeight: "700",
                                  color: active ? colors.primary : colors.subtext,
                                }}
                              >
                                {opt.key === "amount" ? "₹" : "%"}
                              </Text>
                            </View>
                          )}
                          <Text
                            style={{
                              marginTop: 6,
                              fontSize: 12,
                              fontWeight: "700",
                              color: active ? colors.primary : colors.subtext,
                              textAlign: "center",
                            }}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Split by <method> */}
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: 16,
                  }}
                >
                  <Text style={{ fontWeight: "600", color: colors.text }}>
                    {splitMethod === "percentage"
                      ? "Split by Percentage"
                      : splitMethod === "amount"
                      ? "Split by Amount"
                      : "Split by Shares"}
                  </Text>
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>
                    {splitMethod === "percentage"
                      ? `Total: ${splitSum.toFixed(0)}%`
                      : splitMethod === "amount"
                      ? `Total: ₹${splitAmountSum.toFixed(2)}`
                      : `Total: ${splitShareSum.toFixed(0)} shares`}
                  </Text>
                </View>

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
                    {splitMethod === "percentage" && (
                      <>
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
                      </>
                    )}
                    {splitMethod === "amount" && (
                      <>
                        <Text style={{ marginRight: 6, color: colors.text }}>₹</Text>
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
                          value={splitAmounts[m.name]?.toString()}
                          onChangeText={(v) => updateSplitAmount(m.name, v)}
                        />
                      </>
                    )}
                    {splitMethod === "shares" && (
                      <>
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
                          value={splitShares[m.name]?.toString()}
                          onChangeText={(v) => updateSplitShare(m.name, v)}
                        />
                        <Text style={{ marginLeft: 6, color: colors.text }}>
                          {Number(splitShares[m.name]) === 1 ? "share" : "shares"}
                        </Text>
                      </>
                    )}
                  </View>
                ))}

                {/* Live running total — the submit-time Alert validation
                    below still catches it, this is just earlier feedback. */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    backgroundColor: colors.primaryTint,
                    borderRadius: 12,
                    padding: 12,
                    marginTop: 12,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Ionicons
                      name="information-circle-outline"
                      size={16}
                      color={colors.primary}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={{ color: colors.primary, fontSize: 13, fontWeight: "600" }}>
                      {splitMethod === "percentage"
                        ? "Total must equal 100%"
                        : splitMethod === "amount"
                        ? `Total must equal ₹${(parseFloat(expenseAmount) || 0).toFixed(2)}`
                        : "Split proportionally by shares"}
                    </Text>
                  </View>
                  <Text style={{ color: colors.primary, fontWeight: "700" }}>
                    {splitMethod === "percentage"
                      ? `${splitSum.toFixed(0)}%`
                      : splitMethod === "amount"
                      ? `₹${splitAmountSum.toFixed(2)}`
                      : `${splitShareSum.toFixed(0)}`}
                  </Text>
                </View>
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
                    resetExpenseModal();
                    finishTransactionModal();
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
                    {editingExpenseId ? "Save" : "Add Expense"}
                  </Text>
                </TouchableOpacity>
              </View>
              </>
              )}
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

              <ScrollView
                contentContainerStyle={{ paddingBottom: 8 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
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
                showsVerticalScrollIndicator={false}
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

        {showConfetti && (
          <View
            pointerEvents="none"
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          >
            <ConfettiCannon
              count={150}
              origin={{ x: windowWidth / 2, y: 0 }}
              fadeOut
              autoStart
              onAnimationEnd={() => setShowConfetti(false)}
            />
          </View>
        )}
      </View>
      </SafeAreaView>
    </Provider>
  );
}
