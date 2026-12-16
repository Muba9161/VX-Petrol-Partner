import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { AppText, Banner, Button, Glass, Skeleton } from "@/components/ui";
import { errorMessage } from "@/lib/api/errors";

interface OverviewCardProps {
  kicker: string;
  /** Shown on the right of the kicker, such as a status chip. */
  trailing?: ReactNode;
  children: ReactNode;
}

/** Glass card with the small uppercase label the web Overview tiles use. */
export function OverviewCard({ kicker, trailing, children }: OverviewCardProps) {
  return (
    <Glass>
      <View style={styles.stack}>
        <View style={styles.top}>
          <AppText variant="kicker">{kicker}</AppText>
          {trailing}
        </View>
        {children}
      </View>
    </Glass>
  );
}

/** The parts of a React Query result a card needs; also lets a parent pass derived data. */
export interface QueryLike<T> {
  data: T | undefined;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
}

interface QueryBodyProps<T> {
  query: QueryLike<T>;
  /** What failed, in a few words: "Could not load documents." */
  failure: string;
  skeletonHeight?: number;
  children: (data: T) => ReactNode;
}

/** A card's loading and error states, so one failed call does not hide the rest of the Overview. */
export function QueryBody<T>({ query, failure, skeletonHeight = 96, children }: QueryBodyProps<T>) {
  if (query.isPending) return <Skeleton height={skeletonHeight} />;
  if (query.isError || query.data === undefined) {
    return (
      <View style={styles.error}>
        <Banner tone="error" message={errorMessage(query.error, failure)} />
        <Button label="Try again" variant="ghost" size="sm" icon="refresh" onPress={() => query.refetch()} />
      </View>
    );
  }
  return <>{children(query.data)}</>;
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  error: { gap: 10 },
});
