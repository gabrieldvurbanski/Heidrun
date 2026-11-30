import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import Animated, { Easing, FadeInUp } from 'react-native-reanimated';

/** Atraso entre uma seção e a próxima (até a 6ª; depois, todas juntas). */
const STAGGER_MS = 55;

/**
 * Entrada suave: a seção sobe de leve (vem de baixo) e aparece. Só ao surgir na tela (não repete ao atualizar dados).
 * Com "reduzir movimento" ligado no aparelho, o Reanimated pula a animação sozinho.
 */
export function Appear({ index = 0, children }: { index?: number; children: ReactNode }) {
  return (
    <Animated.View
      entering={FadeInUp.duration(380)
        .delay(Math.min(index, 6) * STAGGER_MS)
        .easing(Easing.out(Easing.cubic))}>
      {children}
    </Animated.View>
  );
}

/** Abre os <>fragmentos</> para cada seção de dentro animar (e manter o espaçamento) separadamente. */
function flatten(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement(child) && child.type === Fragment
      ? flatten((child as ReactElement<{ children?: ReactNode }>).props.children)
      : [child],
  );
}

/** Cada filho entra um pouquinho depois do anterior (efeito "cascata"). */
export function AppearList({ children }: { children: ReactNode }) {
  return flatten(children).map((child, index) => (
    <Appear key={isValidElement(child) && child.key !== null ? child.key : index} index={index}>
      {child}
    </Appear>
  ));
}
