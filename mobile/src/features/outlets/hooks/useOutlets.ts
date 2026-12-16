import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OUTLETS_QUERY_KEY } from "../ActiveOutletProvider";
import { outletsApi } from "../api";
import type { CheckedForm } from "../outlet-form";
import type { Outlet } from "../schemas";

const ENTITIES_KEY = ["entities"] as const;

export function useEntities(allowed: boolean) {
  return useQuery({ queryKey: ENTITIES_KEY, queryFn: outletsApi.entities, enabled: allowed });
}

type ReadyForm = Extract<CheckedForm, { outlet: unknown }>;

export interface SaveOutletInput {
  form: ReadyForm;
  /** The entity to use when the form does not add a new one. */
  entityId: string | null;
  /** The outlet being edited, or null to add one. */
  outletId: string | null;
  /**
   * Called once a new entity exists, so a retry after a failed outlet save uses it rather than
   * adding the same PAN again (which the server refuses).
   */
  onEntityCreated: (entityId: string) => void;
}

/**
 * Adds or edits an outlet, adding its business entity first when the form asks for a new one.
 * Afterwards the outlets reload everywhere; a new entity or outlet also changes the checklist.
 */
export function useSaveOutlet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ form, entityId, outletId, onEntityCreated }: SaveOutletInput) => {
      let businessEntityId = entityId;
      if (form.newEntity) {
        businessEntityId = (await outletsApi.createEntity(form.newEntity)).id;
        onEntityCreated(businessEntityId);
      }
      if (!businessEntityId) throw new Error("No business entity selected.");
      const body = { ...form.outlet, businessEntityId };
      return outletId ? outletsApi.update(outletId, body) : outletsApi.create(body);
    },
    // Not awaited: the caller's toast should not wait for the lists to reload.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: OUTLETS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ENTITIES_KEY });
      void queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
  });
}

/** Marks an outlet open or closed. The switch moves at once and moves back if the save fails. */
export function useSetOutletOpen() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ outletId, isOpen }: { outletId: string; isOpen: boolean }) =>
      outletsApi.update(outletId, { isOpen }),
    onMutate: async ({ outletId, isOpen }) => {
      await queryClient.cancelQueries({ queryKey: OUTLETS_QUERY_KEY });
      const previous = queryClient.getQueryData<Outlet[]>(OUTLETS_QUERY_KEY);
      if (previous) {
        queryClient.setQueryData<Outlet[]>(
          OUTLETS_QUERY_KEY,
          previous.map((o) => (o.id === outletId ? { ...o, isOpen } : o)),
        );
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(OUTLETS_QUERY_KEY, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: OUTLETS_QUERY_KEY });
    },
  });
}
