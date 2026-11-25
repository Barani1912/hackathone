import React, { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal,
  ScrollView, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../constants/colors';
import { PREDEFINED_QUESTIONS, CATEGORY_LABELS, PredefinedQuestion } from '../constants/predefinedQuestions';
import { getPredefinedAudio } from '../constants/predefinedAudioMap';
import { playLocalAudio, playBase64Audio } from '../services/audioUtils';
import { BASE_URL } from '../services/api';
import axios from 'axios';

interface PredefinedDrawerProps {
  visible: boolean;
  onClose: () => void;
}

type CategoryKey = PredefinedQuestion['category'];

const CATEGORIES: CategoryKey[] = [
  'intake', 'vital_symptoms', 'symptom_detail', 'history', 'safety', 'general', 'neuro', 'fallback',
];

export const PredefinedDrawer: React.FC<PredefinedDrawerProps> = ({ visible, onClose }) => {
  const insets = useSafeAreaInsets();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('intake');
  const lastVariationRef = useRef<Record<string, number>>({});

  const filtered = PREDEFINED_QUESTIONS.filter((q) => q.category === selectedCategory);

  const pickRandomIndex = (questionId: string, count: number): number => {
    if (count <= 1) return 0;
    const prev = lastVariationRef.current[questionId];
    let next = Math.floor(Math.random() * count);
    if (next === prev) {
      next = (prev + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    lastVariationRef.current[questionId] = next;
    return next;
  };

  const handlePlay = async (q: PredefinedQuestion) => {
    if (playingId === q.id) return;
    setPlayingId(q.id);

    try {
      const filenames =
        q.audio_filenames && q.audio_filenames.length > 0
          ? q.audio_filenames
          : [q.audio_filename];
      const idx = pickRandomIndex(q.id, filenames.length);
      const filename = filenames[idx];
      const localAsset = getPredefinedAudio(filename);

      if (localAsset) {
        await playLocalAudio(localAsset);
      } else {
        const spokenText = q.tamil_native_text?.[idx] || q.tamil_text;
        const resp = await axios.post(`${BASE_URL}/tts/predefined`, {
          question_id: q.id,
          custom_text: spokenText,
        });
        if (resp.data?.audio_b64) {
          await playBase64Audio(resp.data.audio_b64, 'audio/wav');
        }
      }
    } catch (e) {
      console.warn('Audio playback error:', e);
    } finally {
      setPlayingId(null);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.drawer, { paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) }]}>
          {/* Bottom sheet drag indicator */}
          <View style={styles.handleWrap}>
            <View style={styles.dragHandle} />
          </View>

          {/* Header */}
          <View style={styles.drawerHeader}>
            <View style={styles.titleGroup}>
              <View style={styles.iconCircle}>
                <Ionicons name="chatbubbles-outline" size={20} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.drawerTitle}>Ask Predefined Questions</Text>
                <Text style={styles.subtitle}>Tap any question to speak it to the patient in Tamil</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close questions sheet"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Category tabs */}
          <View style={styles.tabContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabContent}
            >
              {CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.tab, isActive ? styles.tabActive : styles.tabInactive]}
                    onPress={() => setSelectedCategory(cat)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.tabText, isActive ? styles.tabTextActive : styles.tabTextInactive]}>
                      {CATEGORY_LABELS[cat]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Clean English-only tappable questions list */}
          <ScrollView
            style={styles.questionList}
            contentContainerStyle={styles.questionListContent}
            showsVerticalScrollIndicator={false}
          >
            {filtered.map((q) => {
              const isPlaying = playingId === q.id;
              return (
                <TouchableOpacity
                  key={q.id}
                  style={[styles.questionRow, isPlaying && styles.questionRowActive]}
                  onPress={() => handlePlay(q)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.englishText, isPlaying && styles.englishTextActive]}>
                    {q.english_text}
                  </Text>
                  <View style={[styles.arrowBtn, isPlaying && styles.arrowBtnActive]}>
                    {isPlaying ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="play" size={15} color={Colors.primary} style={{ marginLeft: 2 }} />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  drawer: {
    backgroundColor: Colors.bgCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '86%',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  handleWrap: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.borderMedium,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.bgCardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContainer: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  tabContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  tabActive: {
    backgroundColor: Colors.primary,
  },
  tabInactive: {
    backgroundColor: Colors.bgCardAlt,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabText: {
    fontSize: 12.5,
  },
  tabTextActive: {
    color: Colors.textInverse,
    fontWeight: '700',
  },
  tabTextInactive: {
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  questionList: {
    flex: 1,
  },
  questionListContent: {
    padding: 16,
    gap: 10,
  },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.bgCard,
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  questionRowActive: {
    backgroundColor: Colors.primaryMuted,
    borderColor: Colors.primary,
  },
  englishText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
    lineHeight: 21,
  },
  englishTextActive: {
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowBtnActive: {
    backgroundColor: Colors.primary,
  },
});
