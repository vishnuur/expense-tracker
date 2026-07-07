import { useState } from "react";
import { Dimensions, FlatList, Text, View } from "react-native";
import GroupCard from "./GroupCard";

const SIDE_PADDING = 16;
const CARD_MARGIN = 12;
const SLOT_WIDTH = Dimensions.get("window").width - SIDE_PADDING * 2;
const CARD_WIDTH = SLOT_WIDTH - CARD_MARGIN * 2;

export default function GroupList({ groups, router, onDelete }: any) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (!groups.length) {
    return (
      <Text style={{ textAlign: "center", marginTop: 50, color: "#888" }}>
        No groups yet. Tap +
      </Text>
    );
  }

  return (
    <View>
      <FlatList
        data={groups}
        keyExtractor={(i) => i.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={SLOT_WIDTH}
        decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: 12 }}
        onMomentumScrollEnd={(e) => {
          const index = Math.round(
            e.nativeEvent.contentOffset.x / SLOT_WIDTH
          );
          setActiveIndex(index);
        }}
        renderItem={({ item }) => (
          <View style={{ width: SLOT_WIDTH, alignItems: "center" }}>
            <GroupCard
              item={item}
              width={CARD_WIDTH}
              onPress={() => router.push(`/group/${item.id}`)}
              onDelete={() => onDelete(item.id, item.title)}
            />
          </View>
        )}
      />

      {groups.length > 1 && (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            marginTop: 12,
          }}
        >
          {groups.map((g: any, i: number) => (
            <View
              key={g.id}
              style={{
                width: i === activeIndex ? 18 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: i === activeIndex ? "#1779ff" : "#d1d5db",
                marginHorizontal: 3,
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}
