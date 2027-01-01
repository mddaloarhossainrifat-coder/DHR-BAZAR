import React from 'react';
import {
  AlertTriangle,
  Box,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  CloudRain,
  Flag,
  Home,
  Layers,
  MapPin,
  MapPinOff,
  Navigation,
  Package,
  PackageCheck,
  PauseCircle,
  RotateCcw,
  RotateCw,
  Send,
  ShieldCheck,
  Sparkles,
  TrafficCone,
  Truck,
  UserX,
  Warehouse,
  Wrench,
  XCircle,
} from 'lucide-react';
import { TrackingIconKey } from '../types';

export const TRACKING_ICON_OPTIONS: { key: TrackingIconKey; label: string }[] = [
  { key: 'check_circle', label: 'Confirmed' },
  { key: 'clock', label: 'Processing / Wait' },
  { key: 'layers', label: 'Preparing' },
  { key: 'package', label: 'Packaging' },
  { key: 'package_check', label: 'Packed / Ready' },
  { key: 'box', label: 'Pickup Ready' },
  { key: 'send', label: 'Handed Over' },
  { key: 'truck', label: 'Courier / Delivery' },
  { key: 'navigation', label: 'In Transit' },
  { key: 'warehouse', label: 'Sorting Center' },
  { key: 'map_pin', label: 'Local Hub' },
  { key: 'building', label: 'Central Hub' },
  { key: 'flag', label: 'Attempted' },
  { key: 'alert_triangle', label: 'Delayed / Alert' },
  { key: 'cloud_rain', label: 'Rain Delay' },
  { key: 'traffic', label: 'Traffic Delay' },
  { key: 'wrench', label: 'System Issue' },
  { key: 'pause', label: 'On Hold' },
  { key: 'user_x', label: 'Unavailable' },
  { key: 'map_pin_alert', label: 'Address Check' },
  { key: 'calendar', label: 'Rescheduled' },
  { key: 'rotate_ccw', label: 'Returned to Hub' },
  { key: 'rotate_cw', label: 'Return Processing' },
  { key: 'shield_check', label: 'Delivered' },
  { key: 'x_circle', label: 'Cancelled' },
  { key: 'home', label: 'Delivered Home' },
  { key: 'sparkles', label: 'Custom / Priority' },
];

export const TrackingStepIcon: React.FC<{
  iconKey?: TrackingIconKey;
  className?: string;
  style?: React.CSSProperties;
}> = ({ iconKey = 'package_check', className = 'w-4 h-4', style }) => {
  switch (iconKey) {
    case 'check_circle':
      return <CheckCircle2 className={className} style={style} />;
    case 'package':
      return <Package className={className} style={style} />;
    case 'box':
      return <Box className={className} style={style} />;
    case 'layers':
      return <Layers className={className} style={style} />;
    case 'send':
      return <Send className={className} style={style} />;
    case 'truck':
      return <Truck className={className} style={style} />;
    case 'navigation':
      return <Navigation className={className} style={style} />;
    case 'warehouse':
      return <Warehouse className={className} style={style} />;
    case 'building':
      return <Building2 className={className} style={style} />;
    case 'map_pin':
      return <MapPin className={className} style={style} />;
    case 'map_pin_alert':
      return <MapPinOff className={className} style={style} />;
    case 'home':
      return <Home className={className} style={style} />;
    case 'clock':
      return <Clock className={className} style={style} />;
    case 'flag':
      return <Flag className={className} style={style} />;
    case 'alert_triangle':
      return <AlertTriangle className={className} style={style} />;
    case 'cloud_rain':
      return <CloudRain className={className} style={style} />;
    case 'traffic':
      return <TrafficCone className={className} style={style} />;
    case 'wrench':
      return <Wrench className={className} style={style} />;
    case 'pause':
      return <PauseCircle className={className} style={style} />;
    case 'user_x':
      return <UserX className={className} style={style} />;
    case 'calendar':
      return <CalendarClock className={className} style={style} />;
    case 'rotate_ccw':
      return <RotateCcw className={className} style={style} />;
    case 'rotate_cw':
      return <RotateCw className={className} style={style} />;
    case 'shield_check':
      return <ShieldCheck className={className} style={style} />;
    case 'x_circle':
      return <XCircle className={className} style={style} />;
    case 'sparkles':
      return <Sparkles className={className} style={style} />;
    case 'package_check':
    default:
      return <PackageCheck className={className} style={style} />;
  }
};
