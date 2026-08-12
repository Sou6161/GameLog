import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, TextInput, ActivityIndicator, Image } from 'react-native';
import { X, Plus, Check, ListBullets } from 'phosphor-react-native';
import { colors, alpha, glow } from '@/constants/theme';
import { useListStore } from '@/store/listStore';

export interface AddToListGame {
  id: string;
  title: string;
  coverUrl?: string;
  genre?: string;
}

// Add/remove a game to any of the user's lists, or spin up a new list with it.
export default function AddToListModal({
  visible,
  game,
  onClose,
}: {
  visible: boolean;
  game: AddToListGame | null;
  onClose: () => void;
}) {
  const lists = useListStore((s) => s.lists);
  const fetchLists = useListStore((s) => s.fetchLists);
  const createList = useListStore((s) => s.createList);
  const updateList = useListStore((s) => s.updateList);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (visible) fetchLists();
  }, [visible]);

  if (!game) return null;

  const inList = (listId: string) =>
    lists.find((l) => l.id === listId)?.games.some((g) => g.id === game.id) ?? false;

  const toggle = async (listId: string) => {
    const list = lists.find((l) => l.id === listId);
    if (!list) return;
    setBusyId(listId);
    const has = inList(listId);
    const games = has
      ? list.games.filter((g) => g.id !== game.id)
      : [...list.games, { id: game.id, title: game.title, coverUrl: game.coverUrl, genre: game.genre }];
    try {
      await updateList(listId, { games });
    } catch {
      // store rolls back on failure
    } finally {
      setBusyId(null);
    }
  };

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    try {
      await createList({
        name,
        games: [{ id: game.id, title: game.title, coverUrl: game.coverUrl, genre: game.genre }],
      });
      setNewName('');
    } catch {
      // ignore; user can retry
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <View className="rounded-t-3xl max-h-[80%]" style={{ backgroundColor: colors.surface }}>
          <View className="flex-row items-center justify-between px-5 py-4" style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text className="font-bold text-lg" style={{ color: colors.text }}>Add to list</Text>
            <TouchableOpacity onPress={onClose} className="w-9 h-9 rounded-full items-center justify-center" style={{ backgroundColor: colors.elevated }}>
              <X size={18} color={colors.text} weight="bold" />
            </TouchableOpacity>
          </View>

          {/* Game being added */}
          <View className="flex-row items-center px-5 py-3" style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
            {game.coverUrl ? (
              <Image source={{ uri: game.coverUrl }} className="w-9 h-12 rounded-lg mr-3" />
            ) : null}
            <Text className="flex-1 font-semibold" style={{ color: colors.text }} numberOfLines={1}>{game.title}</Text>
          </View>

          <ScrollView className="px-5" contentContainerStyle={{ paddingVertical: 12, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
            {/* Create new list */}
            <View className="flex-row items-center mb-3">
              <View className="flex-1 flex-row items-center rounded-xl px-3" style={{ backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border }}>
                <ListBullets size={16} color={colors.textMuted} weight="bold" />
                <TextInput
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="New list name"
                  placeholderTextColor={colors.textMuted}
                  className="flex-1 py-3 px-2"
                  style={{ color: colors.text }}
                />
              </View>
              <TouchableOpacity
                onPress={create}
                disabled={creating || !newName.trim()}
                className="w-11 h-11 rounded-xl items-center justify-center ml-2"
                style={{ backgroundColor: colors.teal, opacity: creating || !newName.trim() ? 0.5 : 1, ...glow(colors.teal, 0.3, 10) }}
              >
                {creating ? <ActivityIndicator color={colors.void} size="small" /> : <Plus size={20} color={colors.void} weight="bold" />}
              </TouchableOpacity>
            </View>

            {lists.length === 0 ? (
              <Text className="text-center py-6 text-sm" style={{ color: colors.textMuted }}>
                No lists yet. Create one above.
              </Text>
            ) : (
              lists.map((list) => {
                const has = inList(list.id);
                return (
                  <TouchableOpacity
                    key={list.id}
                    onPress={() => toggle(list.id)}
                    disabled={busyId === list.id}
                    className="flex-row items-center py-3.5 px-3 rounded-xl mb-2"
                    style={{ backgroundColor: has ? alpha(colors.teal, 0.12) : colors.bg, borderWidth: 1, borderColor: has ? alpha(colors.teal, 0.4) : colors.border }}
                  >
                    <View className="flex-1">
                      <Text className="font-semibold text-base" style={{ color: colors.text }} numberOfLines={1}>{list.name}</Text>
                      <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>{list.games.length} games</Text>
                    </View>
                    {busyId === list.id ? (
                      <ActivityIndicator color={colors.teal} size="small" />
                    ) : has ? (
                      <View className="w-6 h-6 rounded-full items-center justify-center" style={{ backgroundColor: colors.teal }}>
                        <Check size={14} color={colors.void} weight="bold" />
                      </View>
                    ) : (
                      <View className="w-6 h-6 rounded-full" style={{ borderWidth: 2, borderColor: colors.textMuted }} />
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
