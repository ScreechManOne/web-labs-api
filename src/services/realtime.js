import { prisma } from '../db.js';

let io = null;
export const setIo = (instance) => {
  io = instance;
};
export const getIo = () => io;

/**
 * Надсилає подію в кімнату і зберігає її в історії (таблиця Event),
 * щоб клієнт після перепідключення міг отримати пропущені події (seq > lastSeq).
 */
export async function broadcast(room, name, payload) {
  const event = await prisma.event.create({ data: { room, name, payload } });
  io?.to(room).emit(name, { ...payload, _seq: event.seq });
  return event;
}

export async function missedEvents(rooms, afterSeq, limit = 200) {
  return prisma.event.findMany({
    where: { room: { in: rooms }, seq: { gt: afterSeq } },
    orderBy: { seq: 'asc' },
    take: limit,
  });
}
