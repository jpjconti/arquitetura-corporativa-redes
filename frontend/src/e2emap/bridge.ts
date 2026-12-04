/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Ponte entre o mapa E2E e o restante da interface (ex.: a árvore "Macro camadas" da barra
 * lateral). O mapa publica o modelo e a seleção; quem estiver fora dele navega com `go`.
 */
import React from "react";
import type { Model } from "./engine";

type State = { model: Model | null; sel: string; empty?: boolean };
type Go = (id: string) => void;

let state: State = { model: null, sel: "e2e" };
let goImpl: Go | null = null;
let pending: string | null = null;
const subs = new Set<() => void>();

const emit = () => subs.forEach((f) => f());

export const e2eBridge = {
  publish(next: Partial<State>) {
    state = { ...state, ...next };
    emit();
  },
  /** O mapa registra a função de navegação; navegações pedidas antes disso ficam pendentes. */
  register(fn: Go | null) {
    goImpl = fn;
    if (fn && pending) { const id = pending; pending = null; fn(id); }
  },
  go(id: string) {
    if (goImpl && state.model) goImpl(id);
    else pending = id;
  },
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  get: () => state,
};

export const useE2EBridge = () => React.useSyncExternalStore(e2eBridge.subscribe, e2eBridge.get, e2eBridge.get);
