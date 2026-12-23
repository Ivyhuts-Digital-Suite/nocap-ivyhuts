"use client";
import { createContext, useContext } from "react";
import type { Edition } from "@/lib/types";

export interface ReaderCtx { edition: Edition; openArticle: (id: string) => void; goToPage: (n: number) => void; inert: boolean }
export const ReaderContext = createContext<ReaderCtx | null>(null);
export function useReader(): ReaderCtx { const c = useContext(ReaderContext); if (!c) throw new Error("ReaderContext missing"); return c; }
export const InertFlag = createContext(false);
