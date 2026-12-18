import { type ClassValue, clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/** The design's own size and shadow names, which tailwind-merge would otherwise read as colours. */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "h1", "h2", "h3", "h4", "h5",
            "num-xl", "num-lg", "num-md", "num-sm",
            "body-lg", "body-md", "body-sm", "body-xs",
          ],
        },
      ],
      shadow: [{ shadow: ["low", "raised", "float", "sheet"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** club id → allowed category ids; `null` means every category of that club */
export type AccessMap = Record<string | number, number[] | null>

/**
 * Keep only the categories the current user may use inside the selected club.
 * With no club selected (or no access map), every category is returned.
 */
export function categoriesForClub<T extends { id: number }>(
  categories: T[],
  accessMap: AccessMap | undefined,
  clubId: string | number | null | undefined
): T[] {
  if (!accessMap || clubId === null || clubId === undefined || clubId === "") {
    return categories
  }

  const allowed = accessMap[clubId]
  if (allowed === undefined) {
    return []
  }

  return allowed === null ? categories : categories.filter((category) => allowed.includes(category.id))
}
