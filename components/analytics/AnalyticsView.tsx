import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { useCallback, useMemo, useState } from "react";
import { Dimensions, Image, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { BarChart, PieChart } from "react-native-chart-kit";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppTheme } from "../../contexts/AppThemeContext";

const screenWidth = Dimensions.get("window").width;
const COLORS = [
  "#0088FE",
  "#00C49F",
  "#FFBB28",
  "#FF8042",
  "#AF19FF",
  "#FF4560",
];

// Shared analytics UI — used both for a single group's expenses
// (app/analytics.tsx) and for the cross-group Analytics tab
// (app/(tabs)/analytics.tsx), which combines expenses/categories from
// every group the user is in.
export default function AnalyticsView({
  title = "Analytics",
  expenses,
  categories,
  onBack,
}: {
  title?: string;
  expenses: any[];
  categories: { id: string; name: string }[];
  // Only passed by app/analytics.tsx, which is pushed onto the stack from
  // the group screen (and has no native header — see app/_layout.tsx's
  // headerShown: false). The Analytics tab is a bottom-tab root, so it's
  // rendered without this and gets no back button.
  onBack?: () => void;
}) {
  const { colors } = useAppTheme();
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7) // yyyy-mm
  );
  const [compareMonth1, setCompareMonth1] = useState("");
  const [compareMonth2, setCompareMonth2] = useState("");
  // No UI toggles this yet — pie is the only chart type rendered today.
  const chartType = "pie";

  // available months in data
  const availableMonths = useMemo(() => {
    const months = [...new Set(expenses.map((e) => e.date.slice(0, 7)))].sort(
      (a, b) => (a > b ? -1 : 1)
    );
    return months;
  }, [expenses]);

  // filter for selected month
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => e.date.startsWith(selectedMonth)),
    [selectedMonth, expenses]
  );

  const totalExpenditure = filteredExpenses.reduce(
    (sum, e) => sum + Number(e.amount),
    0
  );
  const CATEGORY_MAP = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const categoryData = useMemo(() => {
    const grouped: Record<string, number> = {};
    filteredExpenses.forEach((e) => {
      const categoryName = CATEGORY_MAP[e.category] || e.category;
      grouped[categoryName] = (grouped[categoryName] || 0) + Number(e.amount);
    });

    return Object.entries(grouped).map(([name, value], idx) => ({
      name,
      amount: value,
      color: COLORS[idx % COLORS.length],
      legendFontColor: colors.text,
      legendFontSize: 12,
    }));
  }, [filteredExpenses, CATEGORY_MAP, colors.text]);

  // Shared by the manual "Compare Two Months" chart below and the
  // auto-generated Insights card — totals per category for a given month.
  // Memoized so the useMemos below can list it as a dependency instead of
  // silently reading whatever CATEGORY_MAP/expenses happened to close over.
  const groupByMonth = useCallback(
    (month: string) => {
      const grouped: Record<string, number> = {};
      expenses
        .filter((e) => e.date.startsWith(month))
        .forEach((e) => {
          const categoryName = CATEGORY_MAP[e.category] || e.category;
          grouped[categoryName] =
            (grouped[categoryName] || 0) + Number(e.amount);
        });
      return grouped;
    },
    [expenses, CATEGORY_MAP]
  );

  // The calendar month right before whichever one is selected, for the
  // auto month-over-month comparison in Insights (independent of the
  // manually-picked compareMonth1/compareMonth2 below).
  const previousMonth = useMemo(() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, [selectedMonth]);

  // Plain-English "what changed" summary: this month's top category, and
  // whichever categories moved the most vs. last month.
  const insights = useMemo(() => {
    const thisMonth = groupByMonth(selectedMonth);
    const entries = Object.entries(thisMonth);
    if (entries.length === 0) return null;

    const prevMonth = groupByMonth(previousMonth);
    const hasPrevData = Object.keys(prevMonth).length > 0;

    const [topCategory, topAmount] = entries.reduce((a, b) =>
      b[1] > a[1] ? b : a
    );
    const topPrevAmount = prevMonth[topCategory] || 0;
    const topChangePct =
      topPrevAmount > 0 ? ((topAmount - topPrevAmount) / topPrevAmount) * 100 : null;

    type Delta = { name: string; amount: number; prevAmount: number; delta: number };
    let biggestIncrease: Delta | null = null;
    let biggestDecrease: Delta | null = null;

    if (hasPrevData) {
      const allCategories = Array.from(
        new Set([...Object.keys(thisMonth), ...Object.keys(prevMonth)])
      );
      const deltas: Delta[] = allCategories.map((name) => {
        const amount = thisMonth[name] || 0;
        const prevAmount = prevMonth[name] || 0;
        return { name, amount, prevAmount, delta: amount - prevAmount };
      });

      const increases = deltas.filter((d) => d.delta > 0 && d.name !== topCategory);
      const decreases = deltas.filter((d) => d.delta < 0);

      biggestIncrease = increases.length
        ? increases.reduce((a, b) => (b.delta > a.delta ? b : a))
        : null;
      biggestDecrease = decreases.length
        ? decreases.reduce((a, b) => (b.delta < a.delta ? b : a))
        : null;
    }

    return {
      topCategory,
      topAmount,
      topPrevAmount,
      topChangePct,
      hasPrevData,
      biggestIncrease,
      biggestDecrease,
    };
  }, [selectedMonth, previousMonth, groupByMonth]);

  // comparison chart
  const comparisonData: any = useMemo(() => {
    if (!compareMonth1 || !compareMonth2) return null;

    const data1 = groupByMonth(compareMonth1);
    const data2 = groupByMonth(compareMonth2);

    const comparisonCategories = Array.from(
      new Set([...Object.keys(data1), ...Object.keys(data2)])
    );

    return {
      labels: comparisonCategories,
      datasets: [
        {
          data: comparisonCategories.map((c) => data1[c] || 0),
          color: () => "#1779ff",
        },
        {
          data: comparisonCategories.map((c) => data2[c] || 0),
          color: () => "#FF4560",
        },
      ],
    };
  }, [compareMonth1, compareMonth2, groupByMonth]);

  const roundedData = categoryData.map((c) => Math.round(c.amount));

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.background }}
      edges={["top"]}
    >
      <ScrollView
        contentContainerStyle={{
          padding: 20,
          backgroundColor: colors.background,
          flexGrow: 1,
        }}
      >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        {onBack && (
          <TouchableOpacity onPress={onBack} style={{ padding: 4, marginRight: 8 }}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
        )}
        <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>
          {title}
        </Text>
      </View>

      {expenses.length === 0 ? (
        <View style={{ alignItems: "center", paddingTop: 40 }}>
          <Image
            source={require("../../assets/images/empty-groups.png")}
            style={{ width: 160, height: 160 }}
            resizeMode="contain"
          />
          <Text
            style={{
              fontSize: 20,
              fontWeight: "800",
              color: colors.text,
              marginTop: 8,
            }}
          >
            No data yet
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: colors.subtext,
              textAlign: "center",
              lineHeight: 20,
              marginTop: 8,
              paddingHorizontal: 20,
            }}
          >
            Add an expense to a group to start seeing spending analytics here.
          </Text>
        </View>
      ) : (
        <>
      {/* Month Filter */}
      <Text style={{ fontWeight: "600", color: colors.text }}>
        Select Month
      </Text>
      <View
        style={{
          borderWidth: 1,
          borderColor: colors.inputBorder,
          borderRadius: 8,
          marginVertical: 8,
          overflow: "hidden",
          backgroundColor: colors.inputBackground,
        }}
      >
        <Picker
          selectedValue={selectedMonth}
          onValueChange={setSelectedMonth}
          style={{ height: 50, color: colors.text }}
          dropdownIconColor={colors.text}
        >
          {availableMonths.map((m) => (
            <Picker.Item
              key={m}
              label={new Date(m + "-01").toLocaleString(undefined, {
                month: "long",
                year: "numeric",
              })}
              value={m}
            />
          ))}
        </Picker>
      </View>

      {/* Total */}
      <Text style={{ fontSize: 16, marginBottom: 20, color: colors.text }}>
        Total Expenditure:{" "}
        <Text style={{ fontWeight: "700" }}>₹{totalExpenditure}</Text>
      </Text>

      {/* Insights — plain-English read of what's driving this month's
          spend, compared automatically to the month right before it. */}
      {insights && (
        <View style={{ marginBottom: 24 }}>
          <Text
            style={{ fontSize: 18, fontWeight: "700", marginBottom: 12, color: colors.text }}
          >
            Insights
          </Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              backgroundColor: colors.primaryTint,
              borderRadius: 14,
              padding: 14,
              marginBottom: 10,
            }}
          >
            <Ionicons
              name="trophy"
              size={18}
              color={colors.primary}
              style={{ marginRight: 10, marginTop: 1 }}
            />
            <Text style={{ flex: 1, color: colors.text, fontSize: 13, lineHeight: 19 }}>
              <Text style={{ fontWeight: "700" }}>{insights.topCategory}</Text> is your top
              category this month — ₹{Math.round(insights.topAmount)}
              {insights.topChangePct !== null ? (
                <>
                  , {insights.topChangePct >= 0 ? "up" : "down"}{" "}
                  {Math.abs(Math.round(insights.topChangePct))}% from ₹
                  {Math.round(insights.topPrevAmount)} last month.
                </>
              ) : insights.hasPrevData ? (
                ". You didn't spend on this last month."
              ) : (
                ". No data from last month to compare yet."
              )}
            </Text>
          </View>

          {insights.biggestIncrease && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                backgroundColor: colors.dangerBg,
                borderRadius: 14,
                padding: 14,
                marginBottom: 10,
              }}
            >
              <Ionicons
                name="trending-up"
                size={18}
                color={colors.danger}
                style={{ marginRight: 10, marginTop: 1 }}
              />
              <Text style={{ flex: 1, color: colors.text, fontSize: 13, lineHeight: 19 }}>
                <Text style={{ fontWeight: "700" }}>{insights.biggestIncrease.name}</Text>{" "}
                spend jumped the most this month — ₹
                {Math.round(insights.biggestIncrease.amount)} vs ₹
                {Math.round(insights.biggestIncrease.prevAmount)} last month.
              </Text>
            </View>
          )}

          {insights.biggestDecrease && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                backgroundColor: colors.successBg,
                borderRadius: 14,
                padding: 14,
              }}
            >
              <Ionicons
                name="trending-down"
                size={18}
                color={colors.success}
                style={{ marginRight: 10, marginTop: 1 }}
              />
              <Text style={{ flex: 1, color: colors.text, fontSize: 13, lineHeight: 19 }}>
                <Text style={{ fontWeight: "700" }}>{insights.biggestDecrease.name}</Text>{" "}
                spend dropped the most this month — ₹
                {Math.round(insights.biggestDecrease.amount)} vs ₹
                {Math.round(insights.biggestDecrease.prevAmount)} last month.
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Pie Chart */}
      {categoryData.length > 0 ? (
        chartType === "pie" ? (
          <PieChart
            data={categoryData.map((c) => ({
              name: c.name,
              population: c.amount,
              color: c.color,
              legendFontColor: c.legendFontColor,
              legendFontSize: c.legendFontSize,
            }))}
            width={screenWidth - 40}
            height={220}
            chartConfig={{
              color: () => colors.text,
            }}
            accessor="population"
            backgroundColor="transparent"
            paddingLeft="15"
          />
        ) : (
          <BarChart
            data={{
              labels: categoryData.map((c) => c.name),
              datasets: [
                {
                  data: roundedData,
                },
              ],
            }}
            width={screenWidth - 40}
            height={250}
            fromZero
            yAxisLabel="₹"
            yAxisSuffix=""
            showValuesOnTopOfBars
            chartConfig={{
              backgroundColor: colors.card,
              backgroundGradientFrom: colors.card,
              backgroundGradientTo: colors.card,
              color: () => colors.primary,
              labelColor: () => colors.text,
              barPercentage: 0.5,
              formatYLabel: (yValue: string) => {
                const num = parseFloat(yValue);
                if (num >= 100000) return `${(num / 100000).toFixed(1)}L`;
                if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
                return Math.round(num).toString();
              },
            }}
            style={{
              borderRadius: 8,
            }}
          />
        )
      ) : (
        <Text style={{ color: colors.subtext }}>No expenses this month</Text>
      )}

      {/* Category Breakdown */}
      {categoryData.length > 0 && (
        <View style={{ marginTop: 24 }}>
          <Text
            style={{
              fontSize: 18,
              fontWeight: "700",
              marginBottom: 12,
              color: colors.text,
            }}
          >
            Category Breakdown
          </Text>

          {categoryData.map((c, idx) => (
            <View
              key={idx}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 10,
                borderBottomWidth: idx === categoryData.length - 1 ? 0 : 1,
                borderBottomColor: colors.divider,
              }}
            >
              {/* Left: color dot + name */}
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: c.color,
                    marginRight: 10,
                  }}
                />
                <Text style={{ fontSize: 15, color: colors.text }}>
                  {c.name}
                </Text>
              </View>

              {/* Right: amount */}
              <Text
                style={{ fontSize: 15, fontWeight: "600", color: colors.text }}
              >
                ₹{Math.round(c.amount)}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Comparison Section */}
      <Text
        style={{
          fontSize: 18,
          fontWeight: "700",
          marginTop: 32,
          marginBottom: 12,
          color: colors.text,
        }}
      >
        Compare Two Months
      </Text>

      <Text style={{ marginBottom: 4, color: colors.text }}>Month 1</Text>
      <View
        style={{
          borderWidth: 1,
          borderColor: colors.inputBorder,
          borderRadius: 8,
          marginBottom: 12,
          overflow: "hidden",
          backgroundColor: colors.inputBackground,
        }}
      >
        <Picker
          selectedValue={compareMonth1}
          onValueChange={setCompareMonth1}
          style={{ height: 50, color: colors.text }}
          dropdownIconColor={colors.text}
        >
          <Picker.Item label="Select Month" value="" />
          {availableMonths.map((m) => (
            <Picker.Item
              key={m}
              label={new Date(m + "-01").toLocaleString(undefined, {
                month: "long",
                year: "numeric",
              })}
              value={m}
            />
          ))}
        </Picker>
      </View>
      <Text style={{ marginBottom: 4, color: colors.text }}>Month 2</Text>
      <View
        style={{
          borderWidth: 1,
          borderColor: colors.inputBorder,
          borderRadius: 8,
          marginBottom: 20,
          overflow: "hidden",
          backgroundColor: colors.inputBackground,
        }}
      >
        <Picker
          selectedValue={compareMonth2}
          onValueChange={setCompareMonth2}
          style={{ height: 50, color: colors.text }}
          dropdownIconColor={colors.text}
        >
          <Picker.Item label="Select Month" value="" />
          {availableMonths.map((m) => (
            <Picker.Item
              key={m}
              label={new Date(m + "-01").toLocaleString(undefined, {
                month: "long",
                year: "numeric",
              })}
              value={m}
            />
          ))}
        </Picker>
      </View>

      {comparisonData ? (
        <BarChart
          data={comparisonData}
          width={screenWidth - 40}
          height={220}
          yAxisLabel="₹"
          yAxisSuffix=""
          chartConfig={{
            backgroundColor: colors.card,
            backgroundGradientFrom: colors.card,
            backgroundGradientTo: colors.card,
            decimalPlaces: 0,
            color: () => colors.text,
            labelColor: () => colors.text,
          }}
          verticalLabelRotation={30}
        />
      ) : (
        <Text style={{ color: colors.subtext }}>
          Select two months to compare
        </Text>
      )}
        </>
      )}
      </ScrollView>
    </SafeAreaView>
  );
}
