import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ErrorState, PermissionState, Skeleton } from "@/components/ui";
import { ApiClientError, errorMessage } from "@/lib/api/errors";

interface PanelGateProps<T> {
  query: UseQueryResult<T>;
  /** Shown when the list fails to load and the server gave no message. */
  failMessage: string;
  children: (data: T) => ReactNode;
}

/** Shared first steps of an Operations tab: loading rows, no access, or a failed load with retry. */
export function PanelGate<T>({ query, failMessage, children }: PanelGateProps<T>) {
  if (query.isPending) {
    return (
      <View style={styles.stack}>
        <Skeleton height={64} />
        <Skeleton height={64} />
        <Skeleton height={64} />
      </View>
    );
  }
  if (query.isError) {
    if (query.error instanceof ApiClientError && query.error.status === 403) {
      return <PermissionState askWho="your outlet manager" />;
    }
    return <ErrorState message={errorMessage(query.error, failMessage)} onRetry={() => void query.refetch()} />;
  }
  return <>{children(query.data)}</>;
}

const styles = StyleSheet.create({ stack: { gap: 10 } });
