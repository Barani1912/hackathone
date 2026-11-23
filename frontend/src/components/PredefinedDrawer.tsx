import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal,
  ScrollView, ActivityIndicator,
} from 'react-native';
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
        <View style={styles.drawer}>
          {/* Header */}
          <View style={styles.drawerHeader}>
            <Text style={styles.drawerTitle}>📋 Predefined Questions</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>Tap to play Tamil audio for patient</Text>

          {/* Category tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabRow}>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.tab, selectedCategory === cat && styles.tabActive]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text style={[styles.tabText, selectedCategory === cat && styles.tabTextActive]}>
                  {CATEGORY_LABELS[cat]}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Questions list */}
          <ScrollView style={styles.questionList}>
            {filtered.map((q) => {
              const variations = q.tamil_native_text && q.tamil_native_text.length > 0
                ? q.tamil_native_text
                : [q.tamil_text];

              return (
                <View key={q.id} style={styles.questionItem}>
                  <View style={styles.questionContent}>
                    <Text style={styles.questionId}>{q.id}</Text>
                    <View style={styles.questionTexts}>
                      <Text style={styles.englishText}>{q.english_text}</Text>
                      <Text style={styles.formalTamilText}>Formal: {q.tamil_text}</Text>

                      {/* Native colloquial spoken Tamil phrases */}
                      <View style={styles.variationsContainer}>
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
                            >
                              <Text style={styles.variationPlayIcon}>
                                {isPlayingThis ? '⏳' : '▶'}
                              </Text>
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
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <Text style={styles.note}>
            ⚡ Offline audio enabled: Instant Tamil speech playback with zero API cost
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  drawer: {
    backgroundColor: Colors.bgCard,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '82%',
    paddingBottom: 20,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  drawerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  closeBtn: {
    padding: 6,
  },
  closeBtnText: {
    fontSize: 18,
    color: Colors.textSecondary,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
  },
  tabRow: {
    paddingHorizontal: 12,
    marginBottom: 8,
    flexGrow: 0,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: Colors.bgCardAlt,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tabActive: {
    backgroundColor: Colors.doctor,
    borderColor: Colors.doctor,
  },
  tabText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#fff',
  },
  questionList: {
    paddingHorizontal: 12,
  },
  questionItem: {
    backgroundColor: Colors.bgCardAlt,
    borderRadius: 10,
    padding: 12,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  questionContent: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  questionId: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '700',
    width: 28,
    marginTop: 2,
  },
  questionTexts: {
    flex: 1,
  },
  englishText: {
    fontSize: 14,
    color: Colors.textPrimary,
    fontWeight: '600',
    marginBottom: 2,
  },
  formalTamilText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontStyle: 'italic',
    marginBottom: 6,
  },
  variationsContainer: {
    marginTop: 4,
    gap: 6,
  },
  variationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  variationBtnActive: {
    borderColor: Colors.amber,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  variationPlayIcon: {
    fontSize: 11,
    color: Colors.doctor,
  },
  variationText: {
    fontSize: 13,
    color: Colors.primaryLight,
    fontWeight: '500',
    flexShrink: 1,
    lineHeight: 18,
  },
  variationTextActive: {
    color: Colors.amber,
    fontWeight: '600',
  },
  note: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
});

