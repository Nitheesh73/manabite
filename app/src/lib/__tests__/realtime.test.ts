import { createSharedChannels } from '../realtime';

jest.mock('../supabase', () => ({ supabase: {} }));

function fakeClient() {
  const channels = new Map<string, { on: jest.Mock; subscribe: jest.Mock; subscribed: boolean; cbs: ((p: unknown) => void)[] }>();
  return {
    channels,
    channel: jest.fn((topic: string) => {
      if (!channels.has(topic)) {
        const c = { subscribed: false, cbs: [] as ((p: unknown) => void)[], on: jest.fn(), subscribe: jest.fn() };
        c.on.mockImplementation((_t: string, _f: unknown, cb: (p: unknown) => void) => {
          if (c.subscribed) throw new Error('cannot add callbacks after subscribe()'); // real supabase-js behaviour
          c.cbs.push(cb); return c;
        });
        c.subscribe.mockImplementation(() => { c.subscribed = true; return c; });
        channels.set(topic, c);
      }
      return channels.get(topic)!;
    }),
    removeChannel: jest.fn(async (c: unknown) => { for (const [k, v] of channels) if (v === c) channels.delete(k); }),
  };
}

test('two consumers share one channel; it closes only after the last unsubscribes', () => {
  const client = fakeClient();
  const sub = createSharedChannels(client as never);
  const a = jest.fn(), b = jest.fn();
  const ua = sub('poll:1', [{ event: '*', table: 'poll_votes' }], a);
  const ub = sub('poll:1', [{ event: '*', table: 'poll_votes' }], b); // would throw with naive per-component channels
  expect(client.channel).toHaveBeenCalledTimes(1);
  client.channels.get('poll:1')!.cbs[0]!({ x: 1 });
  expect(a).toHaveBeenCalledWith('poll_votes', { x: 1 });
  expect(b).toHaveBeenCalledTimes(1);
  ua();
  expect(client.removeChannel).not.toHaveBeenCalled();
  ub();
  expect(client.removeChannel).toHaveBeenCalledTimes(1);
  sub('poll:1', [{ event: '*', table: 'poll_votes' }], a)(); // can resubscribe after close
  expect(client.channel).toHaveBeenCalledTimes(2);
});
