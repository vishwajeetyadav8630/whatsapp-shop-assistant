import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBusiness } from '../src/config.js';
import { createAssistant } from '../src/assistant.js';

const business = loadBusiness();

function fresh() {
  const orders = [];
  const escalations = [];
  const assistant = createAssistant(business, {
    onOrder: (order) => orders.push(order),
    onEscalate: (item) => escalations.push(item)
  });
  return { assistant, orders, escalations, session: { stage: 'idle', draft: {} } };
}

test('answers a price question with the full menu', () => {
  const { assistant, session } = fresh();
  const reply = assistant(session, 'rate kya hai');
  assert.equal(reply.messages.length, 2);
  assert.match(reply.messages[0], /Kaju Katli - ₹720 per kg/);
});

test('answers opening hours', () => {
  const { assistant, session } = fresh();
  const reply = assistant(session, 'dukaan kab khulti hai');
  assert.match(reply.messages[0], /9:00 AM to 9:30 PM/);
});

test('explains delivery charge and free threshold', () => {
  const { assistant, session } = fresh();
  const reply = assistant(session, 'home delivery hai?');
  assert.match(reply.messages[1], /₹50/);
  assert.match(reply.messages[1], /₹500/);
});

test('gives the shop address', () => {
  const { assistant, session } = fresh();
  const reply = assistant(session, 'shop kaha hai');
  assert.match(reply.messages[0], /Sadar Bazar/);
});

test('takes an order and saves it with name and phone', () => {
  const { assistant, orders, session } = fresh();
  assistant(session, '2 kg kaju katli order karna hai');
  assistant(session, 'Rakesh');
  const reply = assistant(session, '9876543210');
  assert.equal(orders.length, 1);
  assert.equal(orders[0].name, 'Rakesh');
  assert.equal(orders[0].phone, '9876543210');
  assert.equal(orders[0].itemsTotal, 1440);
  assert.equal(orders[0].total, 1440);
  assert.match(reply.messages[2], /call karke confirm/);
});

test('adds delivery fee below the free threshold', () => {
  const { assistant, orders, session } = fresh();
  assistant(session, '1 kg soan papdi chahiye');
  assistant(session, 'Meena');
  assistant(session, '98765 43210');
  assert.equal(orders[0].itemsTotal, 320);
  assert.equal(orders[0].deliveryFee, 50);
  assert.equal(orders[0].total, 370);
});

test('rejects a short phone number', () => {
  const { assistant, orders, session } = fresh();
  assistant(session, '1 kg rasgulla chahiye');
  assistant(session, 'Meena');
  const reply = assistant(session, '12345');
  assert.equal(orders.length, 0);
  assert.match(reply.messages[0], /10 digit/);
});

test('hands an unknown question to the owner', () => {
  const { assistant, escalations, session } = fresh();
  const reply = assistant(session, 'kya aap shaadi ka catering karte ho');
  assert.equal(escalations.length, 1);
  assert.match(reply.messages[0], /dukaandaar ko bhej diya/);
});

test('asks for items when the order has none', () => {
  const { assistant, session } = fresh();
  const reply = assistant(session, 'order karna hai');
  assert.equal(session.stage, 'ordering');
  assert.match(reply.messages[0], /Kya kya chahiye/);
});
