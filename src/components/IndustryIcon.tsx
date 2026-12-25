import {
  Activity,
  Building2,
  Cpu,
  CreditCard,
  Factory,
  Globe2,
  HeartPulse,
  Landmark,
  Ship,
  ShoppingBag,
  Users,
  Zap,
} from 'lucide-react';

interface IndustryIconProps {
  icon: string;
  className?: string;
}

export function IndustryIcon({ icon, className = 'h-4 w-4' }: IndustryIconProps) {
  switch (icon) {
    case 'globe':
      return <Globe2 className={className} />;
    case 'factory':
      return <Factory className={className} />;
    case 'ship':
      return <Ship className={className} />;
    case 'building':
      return <Building2 className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'landmark':
      return <Landmark className={className} />;
    case 'heart-pulse':
      return <HeartPulse className={className} />;
    case 'credit-card':
      return <CreditCard className={className} />;
    case 'users':
      return <Users className={className} />;
    default:
      return <Activity className={className} />;
  }
}
