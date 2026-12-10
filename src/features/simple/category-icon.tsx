import {
  Briefcase,
  Car,
  Circle,
  CircleEllipsis,
  GraduationCap,
  HeartPulse,
  House,
  Plus,
  Popcorn,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Utensils,
  type LucideIcon,
} from 'lucide-react-native';

/** O banco guarda o nome do ícone (ex.: "shopping-cart"); aqui vira o desenho. */
const ICONS: Record<string, LucideIcon> = {
  house: House,
  'shopping-cart': ShoppingCart,
  car: Car,
  'heart-pulse': HeartPulse,
  'graduation-cap': GraduationCap,
  utensils: Utensils,
  popcorn: Popcorn,
  'shopping-bag': ShoppingBag,
  repeat: Repeat,
  'circle-ellipsis': CircleEllipsis,
  briefcase: Briefcase,
  sparkles: Sparkles,
  'trending-up': TrendingUp,
  plus: Plus,
};

export function categoryIcon(name: string | null | undefined): LucideIcon {
  return (name && ICONS[name]) || Circle;
}
