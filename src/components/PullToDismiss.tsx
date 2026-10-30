import { useEffect, useRef, type ReactNode } from "react";

const CLOSE_AT = 120; // px arrastados que fecham a tela
const FLICK = 0.6; // px/ms: um puxão rápido fecha mesmo com menos distância

/** Decide se o gesto fecha a tela: passou da distância, ou foi um puxão rápido para baixo. */
export const shouldDismiss = (dy: number, ms: number) =>
  dy > CLOSE_AT || (dy > 40 && dy / Math.max(ms, 1) > FLICK);

/**
 * Tela que subiu de baixo desce com o dedo: no topo da rolagem, puxar para baixo arrasta a tela inteira
 * e soltar depois de um tanto volta para a anterior (como fechar um sheet no iOS).
 * Gesto mais de lado que de cima para baixo fica com quem estiver embaixo (carrossel, Swiper).
 * O pai (a camada da tela) é quem rola; a tela anima a saída dela mesma quando `onDismiss` navega.
 */
export function PullToDismiss({
  enabled,
  onDismiss,
  children,
}: {
  enabled: boolean;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // o pai recria o onDismiss a cada render; os listeners ficam os mesmos
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const el = ref.current;
    const scroller = el?.parentElement;
    if (!enabled || !el || !scroller) return;
    let start: { x: number; y: number; t: number } | null = null;
    let dragging = false;
    let dy = 0;

    const reset = (animate: boolean) => {
      el.style.transition = animate
        ? "transform 300ms cubic-bezier(0.2, 0.8, 0.2, 1)"
        : "";
      el.style.transform = "";
    };

    const onStart = (e: TouchEvent) => {
      // painel aberto (portal no body) não chega aqui; tela já rolada não puxa
      start =
        scroller.scrollTop <= 0 && e.touches.length === 1
          ? {
              x: e.touches[0].clientX,
              y: e.touches[0].clientY,
              t: performance.now(),
            }
          : null;
      dragging = false;
      dy = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.touches[0].clientX - start.x;
      dy = e.touches[0].clientY - start.y;
      if (!dragging) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy))
          return void (start = null); // gesto de lado
        if (dy < 8 || scroller.scrollTop > 0) {
          if (dy < -8) start = null; // subindo: é rolagem normal
          return;
        }
        dragging = true;
        el.style.transition = "none";
      }
      e.preventDefault(); // sem o "elástico" do iOS por cima do arrasto
      el.style.transform = `translateY(${Math.max(dy, 0)}px)`;
    };
    const onCancel = () => {
      if (dragging) reset(true); // gesto do sistema (Central de Controle) interrompe: a tela volta
      start = null;
      dragging = false;
    };
    const onEnd = () => {
      if (dragging && start && shouldDismiss(dy, performance.now() - start.t))
        dismiss.current();
      else if (dragging) reset(true);
      start = null;
      dragging = false;
    };

    scroller.addEventListener("touchstart", onStart, { passive: true });
    scroller.addEventListener("touchmove", onMove, { passive: false });
    scroller.addEventListener("touchend", onEnd);
    scroller.addEventListener("touchcancel", onCancel);
    return () => {
      scroller.removeEventListener("touchstart", onStart);
      scroller.removeEventListener("touchmove", onMove);
      scroller.removeEventListener("touchend", onEnd);
      scroller.removeEventListener("touchcancel", onCancel);
      reset(false);
    };
  }, [enabled]);

  // sem will-change: transform fixo viraria a referência dos `fixed` de dentro (rodapé do Confirmar); só existe durante o arrasto
  return (
    <div ref={ref} className="min-h-full">
      {children}
    </div>
  );
}
