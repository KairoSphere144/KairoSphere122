import test from "node:test";
import assert from "node:assert/strict";
import { PROCUREMENT_REALTIME_EVENTS, subscribeToProcurementEvents } from "../src/core/procurement-realtime.js";

function fakeClient() {
  const calls = { topic: null, options: null, listeners: [], status: null, channel: null };
  const channel = {
    on(type, filter, callback) {
      calls.listeners.push({ type, filter, callback });
      return this;
    },
    subscribe(callback) {
      calls.status = callback;
      return this;
    }
  };
  return {
    calls,
    channel(topic, options) {
      calls.topic = topic;
      calls.options = options;
      calls.channel = channel;
      return channel;
    }
  };
}

test("subscribes only to the selected organization's private procurement topic", () => {
  const client = fakeClient();
  const onEvent = () => {};
  const onStatus = () => {};
  const channel = subscribeToProcurementEvents(client, "org-123", onEvent, onStatus);

  assert.equal(channel, client.calls.channel);
  assert.equal(client.calls.topic, "org:org-123:procurement");
  assert.deepEqual(client.calls.options, { config: { private: true } });
  assert.equal(client.calls.listeners.length, 2);
  assert.deepEqual(client.calls.listeners.map(item => item.filter.event), [
    PROCUREMENT_REALTIME_EVENTS.purchaseOrderStatusChanged,
    PROCUREMENT_REALTIME_EVENTS.approvalRecorded
  ]);
  assert.ok(client.calls.listeners.every(item => item.type === "broadcast" && item.callback === onEvent));
  assert.equal(client.calls.status, onStatus);
});

test("rejects a missing client or organization identifier", () => {
  assert.throws(() => subscribeToProcurementEvents(null, "org-123", () => {}), /client and organization ID/);
  assert.throws(() => subscribeToProcurementEvents(fakeClient(), "", () => {}), /client and organization ID/);
});

test("rejects a missing event callback", () => {
  assert.throws(() => subscribeToProcurementEvents(fakeClient(), "org-123"), /event callback/);
});
