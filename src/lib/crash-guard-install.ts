// Primeira coisa que roda no app: liga a rede de proteção antes de carregar o resto (veja crash-guard.tsx).
import { installCrashGuard } from './crash-guard';

installCrashGuard();
