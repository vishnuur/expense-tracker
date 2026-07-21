import { useAppTheme } from "@/contexts/AppThemeContext";
import { useMemo } from "react";
import { Linking, Platform, StyleSheet, TouchableOpacity } from "react-native";
import { WebView } from "react-native-webview";

const MAP_HEIGHT = 160;

// A gold "coin" div-icon drawn entirely in CSS — echoes the app's coin
// motif (see components/CoinDropLoader.tsx) without needing to ship or
// rasterize an image asset into the WebView.
function buildMapHtml(latitude: number, longitude: number) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; margin: 0; padding: 0; }
    .coin-marker {
      width: 28px;
      height: 28px;
      border-radius: 14px;
      background: radial-gradient(circle at 35% 30%, #ffe98a, #f0b90b 60%, #b8860b 100%);
      border: 2px solid #fff8dc;
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      font: 700 13px -apple-system, sans-serif;
      color: #7a5300;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map', {
      zoomControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      touchZoom: false,
      attributionControl: false,
    }).setView([${latitude}, ${longitude}], 15);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    var icon = L.divIcon({
      className: '',
      html: '<div class="coin-marker">₹</div>',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    L.marker([${latitude}, ${longitude}], { icon: icon }).addTo(map);
  </script>
</body>
</html>`;
}

// Small, non-interactive Leaflet preview of where an expense was added.
// Tapping it opens the location in Google Maps rather than growing this
// into a full interactive map — simplest option that still gets the user
// to the real map.
export default function ExpenseLocationMap({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) {
  const { colors } = useAppTheme();
  const html = useMemo(() => buildMapHtml(latitude, longitude), [latitude, longitude]);

  const openInMaps = () => {
    const query = `${latitude},${longitude}`;
    const url =
      Platform.OS === "ios"
        ? `maps:0,0?q=${query}`
        : Platform.OS === "android"
        ? `geo:0,0?q=${query}`
        : `https://www.google.com/maps/search/?api=1&query=${query}`;

    Linking.openURL(url).catch(() =>
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`)
    );
  };

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={openInMaps}
      style={[styles.wrapper, { borderColor: colors.divider }]}
    >
      <WebView
        source={{ html }}
        style={styles.map}
        scrollEnabled={false}
        pointerEvents="none"
        originWhitelist={["*"]}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: MAP_HEIGHT,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    marginBottom: 16,
  },
  map: {
    flex: 1,
  },
});
