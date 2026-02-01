import { loadGroups } from "@/hooks/storage/groupStorage";
import { Picker } from "@react-native-picker/picker";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Dimensions, ScrollView, Text, View } from "react-native";
import { BarChart, PieChart } from "react-native-chart-kit";
import { categories as CategoryList } from "../constants/categories";

const screenWidth = Dimensions.get("window").width;
const COLORS = [
  "#0088FE",
  "#00C49F",
  "#FFBB28",
  "#FF8042",
  "#AF19FF",
  "#FF4560",
];

export default function Analytics() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7) // yyyy-mm
  );
  const [compareMonth1, setCompareMonth1] = useState("");
  const [compareMonth2, setCompareMonth2] = useState("");
  const [chartType, setChartType] = useState("pie");

  useEffect(() => {
    const loadData = async () => {
      if (!groupId) return;

      const groups = await loadGroups();
      const selectedGroup = groups.find((g: any) => g.id === groupId);
      console.log(groups, "groups", groupId);
      setExpenses(selectedGroup?.expenses || []);
    };

    loadData();
  }, [groupId]);

  console.log(expenses, "expenseses");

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
    CategoryList.map((c) => [c.id, c.name])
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
      legendFontColor: "#333",
      legendFontSize: 12,
    }));
  }, [filteredExpenses]);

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

    const categories = Array.from(
      new Set([...Object.keys(data1), ...Object.keys(data2)])
    );

    return {
      labels: categories,
      datasets: [
        {
          data: categories.map((c) => data1[c] || 0),
          color: () => "#1779ff",
        },
        {
          data: categories.map((c) => data2[c] || 0),
          color: () => "#FF4560",
        },
      ],
    };
  }, [compareMonth1, compareMonth2, expenses]);

  const roundedData = categoryData.map((c) => Math.round(c.amount));

  return (
    <ScrollView
      contentContainerStyle={{
        padding: 20,
        backgroundColor: "#fff",
        flexGrow: 1,
      }}
    >
      <Text style={{ fontSize: 22, fontWeight: "700", marginBottom: 16 }}>
        Analytics
      </Text>

      {/* Month Filter */}
      <Text style={{ fontWeight: "600" }}>Select Month</Text>
      <View
        style={{
          borderWidth: 1,
          borderColor: "#ccc",
          borderRadius: 8,
          marginVertical: 8,
          overflow: "hidden",
        }}
      >
        <Picker
          selectedValue={selectedMonth}
          onValueChange={setSelectedMonth}
          style={{ height: 50, color: "#222" }}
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
      <Text style={{ fontSize: 16, marginBottom: 20 }}>
        Total Expenditure:{" "}
        <Text style={{ fontWeight: "700" }}>₹{totalExpenditure}</Text>
      </Text>
      <Picker
        selectedValue={chartType}
        onValueChange={(val) => setChartType(val)}
        style={{
          color: "#333",
          backgroundColor: "#f0f0f0",
          borderRadius: 8,
          marginBottom: 16,
        }}
      >
        <Picker.Item label="Pie Chart" value="pie" />
        <Picker.Item label="Bar Chart" value="bar" />
      </Picker>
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
              color: () => "#555",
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
            yAxisLabel="₹" // 👈 optional, adds ₹ before numbers
            yAxisSuffix=""
            showValuesOnTopOfBars
            chartConfig={{
              backgroundColor: "#fff",
              backgroundGradientFrom: "#fff",
              backgroundGradientTo: "#fff",
              color: () => "#4a90e2",
              labelColor: () => "#333",
              barPercentage: 0.5,
            }}
            formatYLabel={(yValue: any) => {
              const num = parseFloat(yValue);
              if (num >= 100000) return `${(num / 100000).toFixed(1)}L`; // ₹ in lakhs
              if (num >= 1000) return `${(num / 1000).toFixed(1)}k`; // ₹ in thousands
              return Math.round(num).toString(); // round small numbers
            }}
            style={{
              borderRadius: 8,
            }}
          />
        )
      ) : (
        <Text style={{ color: "#888" }}>No expenses this month</Text>
      )}

      {/* Category Breakdown */}
      {categoryData.length > 0 && (
        <View style={{ marginTop: 24 }}>
          <Text
            style={{
              fontSize: 18,
              fontWeight: "700",
              marginBottom: 12,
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
                borderBottomColor: "#eee",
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
                <Text style={{ fontSize: 15, color: "#222" }}>{c.name}</Text>
              </View>

              {/* Right: amount */}
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#222" }}>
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
        }}
      >
        Compare Two Months
      </Text>

      <Text style={{ marginBottom: 4 }}>Month 1</Text>
      <View
        style={{
          borderWidth: 1,
          borderColor: "#ccc",
          borderRadius: 8,
          marginBottom: 12,
          overflow: "hidden",
        }}
      >
        <Picker
          selectedValue={compareMonth1}
          onValueChange={setCompareMonth1}
          style={{ height: 50, color: "#222" }}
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
      <Text style={{ marginBottom: 4 }}>Month 2</Text>
      <View
        style={{
          borderWidth: 1,
          borderColor: "#ccc",
          borderRadius: 8,
          marginBottom: 20,
          overflow: "hidden",
        }}
      >
        <Picker
          selectedValue={compareMonth2}
          onValueChange={setCompareMonth2}
          style={{ height: 50, color: "#222" }}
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
          data={{
            labels: comparisonData.map((c: any) => c.category),
            datasets: [
              {
                data: comparisonData.map((c: any) => c.month1Amount),
                color: () => "#0088FE",
              },
              {
                data: comparisonData.map((c: any) => c.month2Amount),
                color: () => "#FF8042",
              },
            ],
          }}
          width={screenWidth - 40}
          height={220}
          yAxisLabel="₹" // 👈 optional, adds ₹ before numbers
          yAxisSuffix="" // 👈 REQUIRED prop, even if it's empty string
          chartConfig={{
            backgroundColor: "#fff",
            backgroundGradientFrom: "#f9f9f9",
            backgroundGradientTo: "#f9f9f9",
            decimalPlaces: 0,
            color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
            labelColor: () => "#333",
          }}
          verticalLabelRotation={30}
        />
      ) : (
        <Text style={{ color: "#888" }}>Select two months to compare</Text>
      )}
    </ScrollView>
  );
}
