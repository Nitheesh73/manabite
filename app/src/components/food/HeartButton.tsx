import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { ScalePressable } from '../ui/Pressable';
import { useSystemCollection, useToggleSaved } from '@/features/collections/hooks';
import { useAppTheme } from '@/theme/ThemeProvider';
import { motion, touchTarget } from '@/theme/tokens';

/** Favorite / wishlist toggle with a tiny heart bounce. */
export function SaveButton({ groupId, target, list = 'favorites', size = 24 }: {
  groupId: string; target: { group_restaurant_id?: string; dish_id?: string }; list?: 'favorites' | 'wishlist'; size?: number;
}) {
  const { colors, reduceMotion } = useAppTheme();
  const col = useSystemCollection(groupId, list);
  const toggle = useToggleSaved(groupId, list);
  const saved = !!col.data?.items.some((i) => (target.group_restaurant_id ? i.group_restaurant_id === target.group_restaurant_id : i.dish_id === target.dish_id));
  const scale = useSharedValue(1);
  const prev = useRef(saved);
  useEffect(() => {
    if (saved && !prev.current && !reduceMotion) scale.value = withSequence(withSpring(1.35, motion.bouncy), withSpring(1, motion.spring));
    prev.current = saved;
  }, [saved, reduceMotion, scale]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const icon = list === 'favorites' ? (saved ? 'heart' : 'heart-outline') : saved ? 'bookmark' : 'bookmark-outline';
  const label = list === 'favorites' ? (saved ? 'Remove from favorites' : 'Add to favorites') : saved ? 'Remove from wishlist' : 'Add to wishlist';
  return (
    <ScalePressable haptic={false} accessibilityLabel={label} accessibilityState={{ selected: saved }} disabled={!col.data}
      style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}
      onPress={() => col.data && toggle.mutate({ collectionId: col.data.id, target, on: !saved })}>
      <Animated.View style={anim}>
        <Ionicons name={icon} size={size} color={saved ? colors.primary : colors.textMuted} />
      </Animated.View>
    </ScalePressable>
  );
}
