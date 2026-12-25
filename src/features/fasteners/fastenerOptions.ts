import type { FastenerKind } from '../../domain/board';

export const FASTENER_OPTIONS: Array<{
  id: FastenerKind;
  label: string;
  group: string;
  color: string;
}> = [
  { id: 'pin-crimson', label: 'Coral Magnet', group: 'Magnets', color: '#f05a3e' },
  { id: 'pin-cobalt', label: 'Cobalt Magnet', group: 'Magnets', color: '#2d63e2' },
  { id: 'pin-brass', label: 'Butter Magnet', group: 'Magnets', color: '#ffd166' },
  { id: 'pin-pine', label: 'Mint Magnet', group: 'Magnets', color: '#46a87e' },
  { id: 'pin-cream', label: 'Petal Magnet', group: 'Magnets', color: '#f5b8d0' },
  { id: 'tape-gold', label: 'Yellow Tape', group: 'Tape', color: '#ffd166' },
  { id: 'tape-sage', label: 'Mint Tape', group: 'Tape', color: '#79cfa5' },
  { id: 'tape-rose', label: 'Blush Tape', group: 'Tape', color: '#f5b8d0' },
  { id: 'tape-kraft', label: 'Sky Tape', group: 'Tape', color: '#8ac6f2' },
  { id: 'paperclip', label: 'Wire Clip', group: 'Clip', color: '#2d63e2' },
  { id: 'wax-crimson', label: 'Coral Star', group: 'Stickers', color: '#f05a3e' },
  { id: 'wax-pine', label: 'Mint Star', group: 'Stickers', color: '#46a87e' },
  { id: 'wax-brass', label: 'Gold Star', group: 'Stickers', color: '#ffd166' },
  { id: 'none', label: 'None', group: 'None', color: 'transparent' },
];
