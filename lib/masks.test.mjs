import assert from 'node:assert/strict';
import test from 'node:test';
import { eventDate, maskDate, maskTime } from './catalog.ts';

test('dates are formatted while typing, limited to 8 digits', () => {
 assert.equal(maskDate('0'), '0');
 assert.equal(maskDate('08'), '08');
 assert.equal(maskDate('080'), '08/0');
 assert.equal(maskDate('0803'), '08/03');
 assert.equal(maskDate('08032027'), '08/03/2027');
 assert.equal(maskDate('080320271234'), '08/03/2027');
 assert.equal(maskDate('08/03/2027'), '08/03/2027');
 assert.equal(maskDate('08-03-2027'), '08/03/2027');
 assert.equal(maskDate('ab08c03'), '08/03');
 assert.equal(maskDate(''), '');
 // Deleting a slash keeps the text consistent.
 assert.equal(maskDate('08/0'), '08/0');
 assert.equal(eventDate(maskDate('08032027'), new Date('2026-12-07T12:00:00-03:00')), '2027-03-08');
});

test('times are formatted while typing, limited to 4 digits', () => {
 assert.equal(maskTime('9'), '9');
 assert.equal(maskTime('09'), '09');
 assert.equal(maskTime('093'), '09:3');
 assert.equal(maskTime('09305'), '09:30');
 assert.equal(maskTime('09:30'), '09:30');
});
