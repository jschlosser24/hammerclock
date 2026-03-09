import { useUser, useClerk } from '@clerk/clerk-expo';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

export function SignOutButton() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const router = useRouter();

  if (!user) return null;

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace('/(auth)/sign-in');
    } catch (error) {
      // Silent fail - user will see they're still signed in
    }
  };

  // Get user initials for avatar
  const initials = user.firstName && user.lastName
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : user.emailAddresses[0]?.emailAddress[0]?.toUpperCase() || 'U';

  return (
    <Pressable
      onPress={handleSignOut}
      className="px-4 py-2 rounded-lg bg-primary items-center justify-center"
    >
      <Text className="text-white font-semibold">Sign Out</Text>
    </Pressable>
  );
}


