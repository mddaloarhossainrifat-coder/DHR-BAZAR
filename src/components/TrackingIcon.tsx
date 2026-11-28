import React from 'react';
import {
  CheckCircle2,
  Clock,
  Home,
  MapPin,
  Package,
  PackageCheck,
  RotateCcw,
  Sparkles,
  Truck,
} from 'lucide-react';
import { TrackingIconKey } from '../types';

export const TRACKING_ICON_OPTIONS: { key: TrackingIconKey; label: string }[] = [
  { key: 'package_check', label: 'Order Received' },
  { key: 'check_circle', label: 'Confirmed' },
  { key: 'package', label: 'Packed' },
  { key: 'truck', label: 'Courier / Transit' },
  { key: 'map_pin', label: 'Hub / Location' },
  { key: 'home', label: 'Delivered Home' },
  { key: 'clock', label: 'Pending / Hold' },
  { key: 'rotate_ccw', label: 'Returned' },
  { key: 'sparkles', label: 'Priority' },
];

export const TrackingStepIcon: React.FC<{
  iconKey?: TrackingIconKey;
  className?: string;
}> = ({ iconKey = 'package_check', className = 'w-4 h-4' }) => {
  switch (iconKey) {
    case 'check_circle':
      return <CheckCircle2 className={className} />;
    case 'package':
      return <Package className={className} />;
    case 'truck':
      return <Truck className={className} />;
    case 'map_pin':
      return <MapPin className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'rotate_ccw':
      return <RotateCcw className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'package_check':
    default:
      return <PackageCheck className={className} />;
  }
};
