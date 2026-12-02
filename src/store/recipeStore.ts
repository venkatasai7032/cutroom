"use client";

import { create } from "zustand";
import {
  customRecipeName,
  isCustomRecipe,
  MAX_CUSTOM,
  parseCustomRecipes,
  serialiseCustomRecipes,
} from "../lib/customRecipes";
import type { Recipe } from "../lib/recipes";

const KEY = "cutroom-custom-recipes";

type RecipeState = {
  custom: Recipe[];
  hydrate: () => void;
  add: (recipe: Recipe) => void;
  remove: (id: string) => void;
  /** A name that does not collide with what is already saved. */
  suggestName: (base: string) => string;
};

export const useRecipeStore = create<RecipeState>((set, get) => ({
  custom: [],
  hydrate: () => {
    try {
      set({ custom: parseCustomRecipes(localStorage.getItem(KEY)) });
    } catch {
      // storage is optional
    }
  },
  add: (recipe) => {
    if (!isCustomRecipe(recipe)) return;
    const next = [...get().custom.filter((r) => r.id !== recipe.id), recipe].slice(-MAX_CUSTOM);
    try {
      localStorage.setItem(KEY, serialiseCustomRecipes(next));
    } catch {
      // storage is optional
    }
    set({ custom: next });
  },
  remove: (id) => {
    const next = get().custom.filter((r) => r.id !== id);
    try {
      localStorage.setItem(KEY, serialiseCustomRecipes(next));
    } catch {
      // storage is optional
    }
    set({ custom: next });
  },
  suggestName: (base) => customRecipeName(base, get().custom.map((r) => r.label)),
}));
