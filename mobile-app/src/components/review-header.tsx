import { useUser } from '@clerk/expo';
import { SpaceStatus } from '@/components/space-status';

export function ReviewHeader() {
  const { user } = useUser();
  return (
    <SpaceStatus
      profile={{
        name: user?.fullName ?? user?.username ?? 'Signed-in User',
        photoUrl: user?.hasImage ? user.imageUrl : null,
      }}
    />
  );
}
