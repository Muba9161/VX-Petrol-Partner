import { Pressable, StyleSheet, View } from "react-native";
import { AppText, ChoiceChips, Input, Surface } from "@/components/ui";
import { fonts, MIN_TOUCH } from "@/theme/tokens";
import { ENTITY_TYPE_LABELS, type FormErrors, type OutletFormValues } from "../outlet-form";
import { ENTITY_TYPES, type BusinessEntity, type EntityType } from "../schemas";

const NEW_ENTITY = "__new__";

const ENTITY_TYPE_OPTIONS = ENTITY_TYPES.map((value) => ({ value, label: ENTITY_TYPE_LABELS[value] }));

interface EntityFieldsProps {
  entities: readonly BusinessEntity[];
  values: OutletFormValues;
  errors: FormErrors;
  set: <K extends keyof OutletFormValues>(field: K, value: OutletFormValues[K]) => void;
  /** Whether this role may add a new business entity. */
  canAdd: boolean;
}

/** Which business entity owns the outlet: one already on the account, or a new one. */
export function EntityFields({ entities, values, errors, set, canAdd }: EntityFieldsProps) {
  if (values.entityId !== null) {
    const options = entities.map((e) => ({ value: e.id, label: `${e.legalName} (${e.panMasked})` }));
    if (canAdd) options.push({ value: NEW_ENTITY, label: "+ Add a new business entity" });
    return (
      <ChoiceChips
        label="Business entity"
        options={options}
        selected={[values.entityId]}
        onToggle={(value) => set("entityId", value === NEW_ENTITY ? null : value)}
      />
    );
  }

  return (
    <Surface>
      <View style={styles.head}>
        <AppText variant="kicker">Business entity</AppText>
        {entities[0] ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => set("entityId", entities[0]!.id)}
            style={styles.link}
          >
            <AppText variant="meta" color="link" style={styles.linkText}>
              Use existing entity
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <Input
        label="Legal business name"
        placeholder="e.g. Arjun Fuels Private Limited"
        value={values.legalName}
        onChangeText={(text) => set("legalName", text)}
        error={errors.legalName}
      />
      <ChoiceChips<EntityType>
        label="Entity type"
        options={ENTITY_TYPE_OPTIONS}
        selected={[values.entityType]}
        onToggle={(value) => set("entityType", value)}
      />
      <Input
        label="Entity PAN"
        placeholder="AABCA1234F"
        autoCapitalize="characters"
        maxLength={10}
        value={values.pan}
        onChangeText={(text) => set("pan", text)}
        error={errors.pan}
      />
      <Input
        label="GSTIN (optional)"
        placeholder="15-character GSTIN"
        autoCapitalize="characters"
        maxLength={15}
        value={values.gstin}
        onChangeText={(text) => set("gstin", text)}
        error={errors.gstin}
      />
    </Surface>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  link: { minHeight: MIN_TOUCH, justifyContent: "center" },
  linkText: { fontFamily: fonts.bodySemiBold },
});
