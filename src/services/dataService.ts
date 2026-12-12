import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  runTransaction,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { SEED_OPERATIONS, SEED_VEHICLES } from '../data/seedData';
import { ClientOperation, Vehicle } from '../types';

const LS_VEHICLES_KEY = 'layus_motors_vehicles_v1';
const LS_OPERATIONS_KEY = 'layus_motors_operations_v1';
const LS_RECEIPT_COUNTER_KEY = 'layus_motors_receipt_counter_v1';
const LS_SEEDED_KEY = 'layus_motors_seeded_v1';
const LOCAL_SYNC_EVENT = 'layus-local-sync';

function notifyLocalSync() {
  window.dispatchEvent(new Event(LOCAL_SYNC_EVENT));
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
  notifyLocalSync();
}

/**
 * Asegura que los datos iniciales (4 vehículos del catálogo + Kepow D3 + Operación Fabricio Perez)
 * estén cargados la primera vez, tanto en Firestore como en LocalStorage.
 */
export async function ensureSeedData(): Promise<void> {
  if (isFirebaseConfigured && db) {
    const vehSnap = await getDocs(collection(db, 'vehicles'));
    const opSnap = await getDocs(collection(db, 'operations'));

    if (vehSnap.empty && opSnap.empty) {
      const batch = writeBatch(db);
      for (const v of SEED_VEHICLES) {
        batch.set(doc(db, 'vehicles', v.id), v);
      }
      for (const op of SEED_OPERATIONS) {
        batch.set(doc(db, 'operations', op.id), op);
      }
      batch.set(doc(db, 'counters', 'receipts'), { current: 1002 });
      await batch.commit();
    }
    return;
  }

  // Modo Local / Demo
  const alreadySeeded = localStorage.getItem(LS_SEEDED_KEY);
  if (!alreadySeeded) {
    localStorage.setItem(LS_VEHICLES_KEY, JSON.stringify(SEED_VEHICLES));
    localStorage.setItem(LS_OPERATIONS_KEY, JSON.stringify(SEED_OPERATIONS));
    localStorage.setItem(LS_RECEIPT_COUNTER_KEY, '1002');
    localStorage.setItem(LS_SEEDED_KEY, 'true');
    notifyLocalSync();
  }
}

/**
 * Restaura los datos de prueba iniciales (útil para testing/demo).
 */
export async function resetSeedData(): Promise<void> {
  if (isFirebaseConfigured && db) {
    const batch = writeBatch(db);
    for (const v of SEED_VEHICLES) {
      batch.set(doc(db, 'vehicles', v.id), v);
    }
    for (const op of SEED_OPERATIONS) {
      batch.set(doc(db, 'operations', op.id), op);
    }
    batch.set(doc(db, 'counters', 'receipts'), { current: 1002 });
    await batch.commit();
    return;
  }

  localStorage.setItem(LS_VEHICLES_KEY, JSON.stringify(SEED_VEHICLES));
  localStorage.setItem(LS_OPERATIONS_KEY, JSON.stringify(SEED_OPERATIONS));
  localStorage.setItem(LS_RECEIPT_COUNTER_KEY, '1002');
  localStorage.setItem(LS_SEEDED_KEY, 'true');
  notifyLocalSync();
}

export function subscribeVehicles(callback: (vehicles: Vehicle[]) => void): () => void {
  if (isFirebaseConfigured && db) {
    return onSnapshot(collection(db, 'vehicles'), (snap) => {
      const list = snap.docs.map((d) => d.data() as Vehicle);
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      callback(list);
    });
  }

  const emit = () => {
    const list = readLocal<Vehicle[]>(LS_VEHICLES_KEY, SEED_VEHICLES);
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    callback(list);
  };
  emit();
  window.addEventListener(LOCAL_SYNC_EVENT, emit);
  return () => window.removeEventListener(LOCAL_SYNC_EVENT, emit);
}

export function subscribeOperations(
  callback: (operations: ClientOperation[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    return onSnapshot(collection(db, 'operations'), (snap) => {
      const list = snap.docs.map((d) => d.data() as ClientOperation);
      list.sort((a, b) => b.fechaVenta.localeCompare(a.fechaVenta));
      callback(list);
    });
  }

  const emit = () => {
    const list = readLocal<ClientOperation[]>(LS_OPERATIONS_KEY, SEED_OPERATIONS);
    list.sort((a, b) => b.fechaVenta.localeCompare(a.fechaVenta));
    callback(list);
  };
  emit();
  window.addEventListener(LOCAL_SYNC_EVENT, emit);
  return () => window.removeEventListener(LOCAL_SYNC_EVENT, emit);
}

export async function saveVehicle(vehicle: Vehicle): Promise<void> {
  const updated: Vehicle = {
    ...vehicle,
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'vehicles', updated.id), updated);
    return;
  }

  const list = readLocal<Vehicle[]>(LS_VEHICLES_KEY, []);
  const idx = list.findIndex((v) => v.id === updated.id);
  if (idx >= 0) {
    list[idx] = updated;
  } else {
    list.unshift(updated);
  }
  writeLocal(LS_VEHICLES_KEY, list);
}

export async function deleteVehicle(vehicleId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'vehicles', vehicleId));
    return;
  }

  const list = readLocal<Vehicle[]>(LS_VEHICLES_KEY, []).filter((v) => v.id !== vehicleId);
  writeLocal(LS_VEHICLES_KEY, list);
}

export async function saveOperation(operation: ClientOperation): Promise<void> {
  const updated: ClientOperation = {
    ...operation,
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'operations', updated.id), updated);
    return;
  }

  const list = readLocal<ClientOperation[]>(LS_OPERATIONS_KEY, []);
  const idx = list.findIndex((o) => o.id === updated.id);
  if (idx >= 0) {
    list[idx] = updated;
  } else {
    list.unshift(updated);
  }
  writeLocal(LS_OPERATIONS_KEY, list);
}

export async function deleteOperation(operationId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'operations', operationId));
    return;
  }

  const list = readLocal<ClientOperation[]>(LS_OPERATIONS_KEY, []).filter(
    (o) => o.id !== operationId
  );
  writeLocal(LS_OPERATIONS_KEY, list);
}

export async function getNextReceiptNumber(): Promise<number> {
  if (isFirebaseConfigured && db) {
    const counterRef = doc(db, 'counters', 'receipts');
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef);
      const current = snap.exists() ? (snap.data().current as number) || 1002 : 1002;
      const next = current + 1;
      tx.set(counterRef, { current: next }, { merge: true });
      return next;
    });
  }

  const raw = localStorage.getItem(LS_RECEIPT_COUNTER_KEY);
  const current = raw ? parseInt(raw, 10) : 1002;
  const next = (isNaN(current) ? 1002 : current) + 1;
  localStorage.setItem(LS_RECEIPT_COUNTER_KEY, String(next));
  return next;
}
