import React, { useState } from 'react';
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
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey>('intake');

  const filtered = PREDEFINED_QUESTIONS.filter((q) => q.category === selectedCategory);

  const handlePlay = async (q: PredefinedQuestion, variationIdx: number = 0) => {
    const playKey = `${q.id}_${variationIdx}`;
    if (playingKey === playKey) return;
    setPlayingKey(playKey);

    try {
      const filename = q.audio_filenames?.[variationIdx] || q.audio_filename;
      const localAsset = getPredefinedAudio(filename);

      if (localAsset) {
        // Offline zero-cost instant playback
        await playLocalAudio(localAsset);
      } else {
        // Fallback to backend TTS if audio file not in bundle
        const spokenText = q.tamil_native_text?.[variationIdx] || q.tamil_text;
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
      setPlayingKey(null);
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
        <View style={[styles.drawer, { paddingTop: 16, paddingBottom: Math.max(insets.bottom, 16) }]}>
          {/* Header */}
          <View style={styles.drawerHeader}>
            <View style={styles.titleGroup}>
              <View style={styles.iconCircle}>
                <Ionicons name="chatbubbles-outline" size={20} color={Colors.primary} />
              </View>
              <View>
                <Text style={styles.drawerTitle}>Predefined Clinical Questions</Text>
                <Text style={styles.subtitle}>Tap any Tamil phrase to speak to patient</Text>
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

          {/* Questions list */}
          <ScrollView
            style={styles.questionList}
            contentContainerStyle={styles.questionListContent}
            showsVerticalScrollIndicator={false}
          >
            {filtered.map((q) => {
              const variations = q.tamil_native_text && q.tamil_native_text.length > 0
                ? q.tamil_native_text
                : [q.tamil_text];

              return (
                <View key={q.id} style={styles.questionCard}>
                  {/* Top: ID Badge & English Question */}
                  <View style={styles.cardHeader}>
                    <View style={styles.idBadge}>
                      <Text style={styles.idBadgeText}>{q.id}</Text>
                    </View>
                    <Text style={styles.englishText}>{q.english_text}</Text>
                  </View>

                  {/* Formal Tamil reference */}
                  <View style={styles.formalRow}>
                    <Text style={styles.formalLabel}>Formal:</Text>
                    <Text style={styles.formalTamilText}>{q.tamil_text}</Text>
                  </View>

                  {/* Native colloquial spoken Tamil phrases */}
                  <View style={styles.variationsContainer}>
                    <Text style={styles.variationsLabel}>Spoken Tamil Options (Tap to play):</Text>
                    {variations.map((text, idx) => {
                      const isPlayingThis = playingKey === `${q.id}_${idx}`;
                      return (
                        <TouchableOpacity
                          key={idx}
                          style={[
                            styles.variationBtn,
                            isPlayingThis && styles.variationBtnActive,
                          ]}
                          onPress={() => handlePlay(q, idx)}
                          activeOpacity={0.75}
                        >
                          <View style={[styles.playIconCircle, isPlayingThis && styles.playIconCircleActive]}>
                            {isPlayingThis ? (
                              <ActivityIndicator size="small" color={Colors.primary} />
                            ) : (
                              <Ionicons name="volume-medium" size={16} color={Colors.primary} />
                            )}
                          </View>
                          <Text
                            style={[
                              styles.variationText,
                              isPlayingThis && styles.variationTextActive,
                            ]}
                          >
                            {text}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </ScrollView>

          {/* Footer note */}
          <View style={styles.footerBanner}>
            <Ionicons name="shield-checkmark-outline" size={16} color={Colors.primary} />
            <Text style={styles.footerText}>
              Zero-latency offline audio enabled: Instant Tamil speech playback with zero API cost
            </Text>
          </View>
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
    height: '88%',
    borderWidth: 1,
    borderColor: Colors.border,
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
    width: 36,
    height: 36,
    borderRadius: 18,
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
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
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
    fontSize: 12,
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
    gap: 12,
  },
  questionCard: {
    backgroundColor: Colors.bgCard,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 8,
  },
  idBadge: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 1,
  },
  idBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  englishText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    lineHeight: 20,
  },
  formalRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
    paddingLeft: 4,
  },
  formalLabel: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  formalTamilText: {
    flex: 1,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  variationsContainer: {
    gap: 8,
  },
  variationsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  variationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: Colors.primaryMuted,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  variationBtnActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  playIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E0F2FE',
  },
  playIconCircleActive: {
    borderColor: Colors.primary,
  },
  variationText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: Colors.textPrimary,
    lineHeight: 19,
  },
  variationTextActive: {
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  footerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: Colors.primaryMuted,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footerText: {
    flex: 1,
    fontSize: 11,
    color: Colors.primaryDark,
    fontWeight: '500',
    lineHeight: 15,
  },
});
