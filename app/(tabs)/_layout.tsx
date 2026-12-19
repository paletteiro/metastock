import { Tabs } from 'expo-router';
import { View, Text } from 'react-native';
import { Radius } from '../../constants/theme';
import { useTheme } from '../../hooks/useTheme';
import { LogoMark } from '../../components/LogoMark';

function TabIcon({ name, focused, label }: { name: string; focused: boolean; label: string }) {
  const { colors } = useTheme();
  const icons: Record<string, string> = { history: '◈', settings: '◎' };
  const isGenerate = name === 'generate';
  return (
    <View style={[{ alignItems: 'center', gap: 3, paddingHorizontal: 16, paddingVertical: 6, borderRadius: Radius.full }, !isGenerate && focused && { backgroundColor: colors.violetBg }]}>
      {isGenerate ? (
        <View style={{ opacity: focused ? 1 : 0.4 }}>
          <LogoMark size={36} />
        </View>
      ) : (
        <Text style={[{ fontSize: 16, color: colors.textTertiary }, focused && { color: colors.violet }]}>
          {icons[name]}
        </Text>
      )}
      <Text style={[{ fontSize: 10, color: colors.textTertiary, fontFamily: 'DMSans_500Medium' }, focused && { color: colors.violetLight }]}>
        {label}
      </Text>
    </View>
  );
}

export default function TabLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 0.5,
          height: 72,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarShowLabel: false,
      }}
    >
      <Tabs.Screen name="index" options={{ tabBarIcon: ({ focused }) => <TabIcon name="generate" focused={focused} label="Generate" /> }} />
      <Tabs.Screen name="history" options={{ tabBarIcon: ({ focused }) => <TabIcon name="history" focused={focused} label="History" /> }} />
      <Tabs.Screen name="settings" options={{ tabBarIcon: ({ focused }) => <TabIcon name="settings" focused={focused} label="Settings" /> }} />
    </Tabs>
  );
}
