import { trait } from 'koota';

export const Interactable = trait({
  deviceId: '',
  deviceType: 'switch', // 'switch' | 'door' | 'valve'
  isActive: false,
  progress: 0, // 0-1 for door open, valve value
});
