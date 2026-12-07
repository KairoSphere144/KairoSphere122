export const PROCUREMENT_REALTIME_EVENTS = Object.freeze({
  purchaseOrderStatusChanged: "purchase_order.status_changed",
  approvalRecorded: "approval.recorded"
});

export function subscribeToProcurementEvents(client, organizationId, onEvent, onStatus = () => {}) {
  if (!client || typeof organizationId !== "string" || !organizationId) {
    throw new Error("A Supabase client and organization ID are required.");
  }
  if (typeof onEvent !== "function") {
    throw new Error("A procurement event callback is required.");
  }

  const topic = `org:${organizationId}:procurement`;
  return client
    .channel(topic, { config: { private: true } })
    .on("broadcast", { event: PROCUREMENT_REALTIME_EVENTS.purchaseOrderStatusChanged }, onEvent)
    .on("broadcast", { event: PROCUREMENT_REALTIME_EVENTS.approvalRecorded }, onEvent)
    .subscribe(onStatus);
}
