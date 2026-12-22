import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system";
import * as Notifications from "expo-notifications";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { API_BASE, API_ROOT } from "../config/api";
import { secureStorage } from "../services/secureStorage";
import { apiRequest } from "../services/apiClient";

export default function VideoAnalysisScreen({ navigation }) {
  const { theme } = useTheme();
  const [mode, setMode] = useState("upload"); // "upload" | "link"
  const [title, setTitle] = useState("");
  const [sport, setSport] = useState("Football");
  const [jersey, setJersey] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [matchId, setMatchId] = useState(null);
  const [statusText, setStatusText] = useState("");
  const [candidates, setCandidates] = useState([]);
  const uploadTaskRef = useRef(null);

  async function pickFromGallery() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission Required", "Please allow media library access to upload match videos.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]) {
      setSelectedVideo(result.assets[0]);
    }
  }

  async function recordVideo() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission Required", "Please allow camera access to record match footage.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]) {
      setSelectedVideo(result.assets[0]);
    }
  }

  async function pollMatchStatus(id) {
    setStatusText("Scanning video & detecting players...");
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      try {
        const res = await apiRequest(`/matches/${id}`);
        const m = res.match;
        if (m.status === "failed") {
          setStatusText(`Failed: ${m.error_message || "Analysis error"}`);
          return;
        }
        if (m.candidates && m.candidates.length > 0) {
          setCandidates(m.candidates);
          setStatusText("Select your player below to run full AI kinematics:");
          return;
        }
        if (m.status === "completed") {
          setStatusText("Analysis complete!");
          await Notifications.scheduleNotificationAsync({
            content: {
              title: "SportIQ Analysis Ready",
              body: `Your ${m.sport} match report for "${m.title}" is ready to view.`,
            },
            trigger: null,
          });
          return;
        }
      } catch {
        // continue polling
      }
    }
    setStatusText("Still processing in background. Check History tab shortly.");
  }

  async function startUpload() {
    if (!title.trim()) {
      Alert.alert("Missing Title", "Please enter a match title.");
      return;
    }
    if (mode === "link") {
      if (!videoUrl.trim().startsWith("http")) {
        Alert.alert("Invalid URL", "Please enter a valid http/https video link.");
        return;
      }
      setUploading(true);
      try {
        const res = await apiRequest("/matches/import-link", {
          method: "POST",
          body: {
            video_url: videoUrl.trim(),
            title: title.trim(),
            sport,
            match_date: new Date().toISOString().split("T")[0],
            jersey_number: jersey ? parseInt(jersey, 10) : null,
          },
        });
        setMatchId(res.match_id);
        pollMatchStatus(res.match_id);
      } catch (err) {
        Alert.alert("Import Failed", err.message);
      } finally {
        setUploading(false);
      }
      return;
    }

    if (!selectedVideo) {
      Alert.alert("No Video Selected", "Record or choose a video from your gallery first.");
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setCandidates([]);
    try {
      const token = await secureStorage.getAccessToken();
      const task = FileSystem.createUploadTask(
        `${API_BASE}/matches/upload`,
        selectedVideo.uri,
        {
          httpMethod: "POST",
          uploadType: FileSystem.FileSystemUploadType.MULTIPART,
          fieldName: "video",
          headers: { Authorization: `Bearer ${token}` },
          parameters: {
            title: title.trim(),
            sport,
            match_date: new Date().toISOString().split("T")[0],
            ...(jersey ? { jersey_number: jersey } : {}),
          },
        },
        (progress) => {
          const pct = progress.totalBytesExpectedToSend
            ? progress.totalBytesSent / progress.totalBytesExpectedToSend
            : 0;
          setUploadProgress(Math.round(pct * 100));
        }
      );
      uploadTaskRef.current = task;
      const result = await task.uploadAsync();
      if (!result) return;
      const data = JSON.parse(result.body || "{}");
      if (result.status >= 400) {
        throw new Error(data.detail || "Upload failed");
      }
      setMatchId(data.match_id);
      pollMatchStatus(data.match_id);
    } catch (err) {
      Alert.alert("Upload Error", err.message);
    } finally {
      setUploading(false);
      uploadTaskRef.current = null;
    }
  }

  async function cancelUpload() {
    if (uploadTaskRef.current) {
      await uploadTaskRef.current.cancelAsync();
      setUploading(false);
      setUploadProgress(0);
      Alert.alert("Cancelled", "Video upload was cancelled.");
    }
  }

  async function selectPlayer(trackId, detectedJersey) {
    try {
      setStatusText("Running AI kinematics & generating report...");
      await apiRequest("/analysis/select-player", {
        method: "POST",
        body: {
          match_id: matchId,
          track_id: trackId,
          jersey_number: detectedJersey || (jersey ? parseInt(jersey, 10) : null),
        },
      });
      setCandidates([]);
      pollMatchStatus(matchId);
    } catch (err) {
      Alert.alert("Selection Failed", err.message);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.bg }} contentContainerStyle={styles.container}>
      <View style={styles.modeRow}>
        {["upload", "link"].map((m) => (
          <TouchableOpacity
            key={m}
            onPress={() => setMode(m)}
            style={[
              styles.modeBtn,
              { backgroundColor: mode === m ? theme.primary : theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={{ color: mode === m ? "#090e1a" : theme.text, fontWeight: "700" }}>
              {m === "upload" ? "Camera / Gallery" : "Video Link"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.label, { color: theme.textSecondary }]}>Match Title</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border }]}
          placeholder="e.g. Weekend League Semi-Final"
          placeholderTextColor={theme.textSecondary}
          value={title}
          onChangeText={setTitle}
        />

        <Text style={[styles.label, { color: theme.textSecondary }]}>Sport</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border }]}
          placeholder="Football / Basketball / Volleyball"
          placeholderTextColor={theme.textSecondary}
          value={sport}
          onChangeText={setSport}
        />

        <Text style={[styles.label, { color: theme.textSecondary }]}>Jersey Number (Optional)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border }]}
          placeholder="e.g. 10"
          placeholderTextColor={theme.textSecondary}
          keyboardType="numeric"
          value={jersey}
          onChangeText={setJersey}
        />

        {mode === "upload" ? (
          <View style={styles.mediaRow}>
            <TouchableOpacity
              style={[styles.mediaBtn, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}
              onPress={recordVideo}
            >
              <Ionicons name="camera-outline" size={22} color={theme.primary} />
              <Text style={{ color: theme.text, fontWeight: "600" }}>Record</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.mediaBtn, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}
              onPress={pickFromGallery}
            >
              <Ionicons name="images-outline" size={22} color={theme.primary} />
              <Text style={{ color: theme.text, fontWeight: "600" }}>Gallery</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={[styles.label, { color: theme.textSecondary }]}>YouTube / Direct Video URL</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.cardAlt, color: theme.text, borderColor: theme.border }]}
              placeholder="https://..."
              placeholderTextColor={theme.textSecondary}
              autoCapitalize="none"
              value={videoUrl}
              onChangeText={setVideoUrl}
            />
          </>
        )}

        {selectedVideo && mode === "upload" && (
          <Text style={{ color: theme.success, fontSize: 12, marginTop: 8 }}>
            Selected: {selectedVideo.fileName || "match_video.mp4"}
          </Text>
        )}

        {uploading ? (
          <View style={{ marginTop: 16, gap: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: theme.text }}>Uploading... {uploadProgress}%</Text>
              <TouchableOpacity onPress={cancelUpload}>
                <Text style={{ color: theme.danger, fontWeight: "700" }}>Cancel</Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.progressBg, { backgroundColor: theme.cardAlt }]}>
              <View style={[styles.progressFill, { width: `${uploadProgress}%`, backgroundColor: theme.primary }]} />
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: theme.primary }]}
            onPress={startUpload}
          >
            <Text style={styles.submitText}>Start AI Analysis</Text>
          </TouchableOpacity>
        )}
      </View>

      {statusText ? (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={{ color: theme.primary, fontWeight: "700" }}>{statusText}</Text>
          {candidates.length > 0 && (
            <View style={styles.candGrid}>
              {candidates.map((c) => (
                <TouchableOpacity
                  key={c.track_id}
                  style={[styles.candCard, { backgroundColor: theme.cardAlt, borderColor: theme.border }]}
                  onPress={() => selectPlayer(c.track_id, c.detected_jersey_number)}
                >
                  <Image
                    source={{ uri: `${API_ROOT}${c.thumbnail_url}` }}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                  <Text style={{ color: theme.text, fontWeight: "700", fontSize: 12 }}>
                    Track #{c.track_id}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 36 },
  modeRow: { flexDirection: "row", gap: 10 },
  modeBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: "center" },
  card: { padding: 16, borderRadius: 16, borderWidth: 1 },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6, marginTop: 10 },
  input: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14 },
  mediaRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  mediaBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  progressBg: { height: 8, borderRadius: 4, overflow: "hidden" },
  progressFill: { height: 8, borderRadius: 4 },
  submitBtn: { marginTop: 18, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  submitText: { color: "#090e1a", fontWeight: "800", fontSize: 15 },
  candGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  candCard: { width: "30%", padding: 8, borderRadius: 10, borderWidth: 1, alignItems: "center", gap: 6 },
  thumb: { width: 70, height: 100, borderRadius: 6 },
});
