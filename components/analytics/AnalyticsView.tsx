import { Picker } from "@react-native-picker/picker";
import { useMemo, useState } from "react";
import { Dimensions, Image, ScrollView, Text, View } from "react-native";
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
}: {
  title?: string;
  expenses: any[];
  categories: { id: string; name: string }[];
}) {
  const { colors } = useAppTheme();
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7) // yyyy-mm
  );
  const [compareMonth1, setCompareMonth1] = useState("");
  const [compareMonth2, setCompareMonth2] = useState("");
  const [chartType, setChartType] = useState("pie");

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
  const CATEGORY_MAP = Object.fromEntries(
    categories.map((c) => [c.id, c.name])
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
  }, [filteredExpenses, colors.text]);

  // comparison chart
  const comparisonData: any = useMemo(() => {
    if (!compareMonth1 || !compareMonth2) return null;

    const groupByMonth = (month: string) => {
      const grouped: Record<string, number> = {};
      expenses
        .filter((e) => e.date.startsWith(month))
        .forEach((e) => {
          const categoryName = CATEGORY_MAP[e.category] || e.category;
          grouped[categoryName] =
            (grouped[categoryName] || 0) + Number(e.amount);
        });
      return grouped;
    };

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
  }, [compareMonth1, compareMonth2, expenses]);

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
      <Text
        style={{
          fontSize: 22,
          fontWeight: "700",
          marginBottom: 16,
          color: colors.text,
        }}
      >
        {title}
      </Text>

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
