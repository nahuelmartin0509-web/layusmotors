import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
  UpdateData,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../config/firebase';
import { SEED_OPERATIONS, SEED_VEHICLES } from '../data/seedData';
import { CashSale, ClientOperation, PublicCatalogVehicle, Vehicle } from '../types';

const LS_VEHICLES_KEY = 'layus_motors_vehicles_v1';
const LS_PUBLIC_CATALOG_KEY = 'layus_motors_public_catalog_v1';
const LS_PUBLIC_WHATSAPP_KEY = 'layus_motors_public_whatsapp_v1';
const LS_OPERATIONS_KEY = 'layus_motors_operations_v1';
const LS_CASH_SALES_KEY = 'layus_motors_cash_sales_v1';
const LS_RECEIPT_COUNTER_KEY = 'layus_motors_receipt_counter_v1';
const LS_SEEDED_KEY = 'layus_motors_seeded_v1';
const LOCAL_SYNC_EVENT = 'layus-local-sync';
const DEFAULT_SALES_WHATSAPP = '3858487133';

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
 * Elimina recursivamente cualquier propiedad con valor `undefined` en objetos y arreglos
 * para evitar errores de Firestore (`Unsupported field value: undefined`).
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        cleaned[key] = sanitizeForFirestore(val);
      }
    }
    return cleaned as T;
  }
  return value;
}

/**
 * Extrae una versión pública sanitizada del vehículo (sin costo, precio ni datos de cliente).
 */
export function toPublicCatalogVehicle(v: Vehicle): PublicCatalogVehicle {
  const inferredBrand =
    v.marca?.trim() ||
    v.nombre.split(/[\s-]+/)[0]?.trim() ||
    'Layus Motors';
  const inferredCategory =
    v.categoria ||
    (v.nombre.toLowerCase().includes('monopatín') ||
    v.nombre.toLowerCase().includes('monopatin')
      ? 'Monopatín'
      : 'Moto');
  const descParts = [v.detalles?.trim(), v.kilometraje ? `Km: ${v.kilometraje}` : '']
    .filter(Boolean)
    .join(' • ');

  return {
    id: v.id,
    marca: inferredBrand.toUpperCase(),
    modelo: v.modelo?.trim() || v.nombre,
    ...(v.anio ? { anio: v.anio } : {}),
    descripcion: descParts || v.nombre,
    fotos: v.fotos || [],
    categoria: inferredCategory,
    fechaActualizacion: new Date().toISOString(),
  };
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
        batch.set(doc(db, 'vehicles', v.id), sanitizeForFirestore(v));
        if (v.estado === 'disponible') {
          batch.set(
            doc(db, 'catalogo_publico', v.id),
            sanitizeForFirestore(toPublicCatalogVehicle(v))
          );
        }
      }
      for (const op of SEED_OPERATIONS) {
        batch.set(doc(db, 'operations', op.id), sanitizeForFirestore(op));
      }
      batch.set(doc(db, 'counters', 'receipts'), { current: 1002 });
      await batch.commit();
    }
    return;
  }

  const alreadySeeded = localStorage.getItem(LS_SEEDED_KEY);
  if (!alreadySeeded) {
    localStorage.setItem(LS_VEHICLES_KEY, JSON.stringify(SEED_VEHICLES));
    localStorage.setItem(
      LS_PUBLIC_CATALOG_KEY,
      JSON.stringify(
        SEED_VEHICLES.filter((v) => v.estado === 'disponible').map(
          toPublicCatalogVehicle
        )
      )
    );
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
      batch.set(doc(db, 'vehicles', v.id), sanitizeForFirestore(v));
      if (v.estado === 'disponible') {
        batch.set(
          doc(db, 'catalogo_publico', v.id),
          sanitizeForFirestore(toPublicCatalogVehicle(v))
        );
      } else {
        batch.delete(doc(db, 'catalogo_publico', v.id));
      }
    }
    for (const op of SEED_OPERATIONS) {
      batch.set(doc(db, 'operations', op.id), sanitizeForFirestore(op));
    }
    batch.set(doc(db, 'counters', 'receipts'), { current: 1002 });
    await batch.commit();
    return;
  }

  localStorage.setItem(LS_VEHICLES_KEY, JSON.stringify(SEED_VEHICLES));
  localStorage.setItem(
    LS_PUBLIC_CATALOG_KEY,
    JSON.stringify(
      SEED_VEHICLES.filter((v) => v.estado === 'disponible').map(
        toPublicCatalogVehicle
      )
    )
  );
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

export function subscribePublicCatalog(
  callback: (vehicles: PublicCatalogVehicle[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    return onSnapshot(collection(db, 'catalogo_publico'), (snap) => {
      const list = snap.docs.map((d) => d.data() as PublicCatalogVehicle);
      list.sort((a, b) => b.fechaActualizacion.localeCompare(a.fechaActualizacion));
      callback(list);
    });
  }

  const emit = () => {
    const fallback = SEED_VEHICLES.filter((v) => v.estado === 'disponible').map(
      toPublicCatalogVehicle
    );
    const list = readLocal<PublicCatalogVehicle[]>(LS_PUBLIC_CATALOG_KEY, fallback);
    list.sort((a, b) => b.fechaActualizacion.localeCompare(a.fechaActualizacion));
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
    await setDoc(doc(db, 'vehicles', updated.id), sanitizeForFirestore(updated));
    const publicRef = doc(db, 'catalogo_publico', updated.id);
    if (updated.estado === 'disponible') {
      await setDoc(publicRef, sanitizeForFirestore(toPublicCatalogVehicle(updated)));
    } else {
      await deleteDoc(publicRef);
    }
    return;
  }

  const list = readLocal<Vehicle[]>(LS_VEHICLES_KEY, []);
  const idx = list.findIndex((v) => v.id === updated.id);
  if (idx >= 0) {
    list[idx] = updated;
  } else {
    list.unshift(updated);
  }
  localStorage.setItem(LS_VEHICLES_KEY, JSON.stringify(list));

  const publicList = list
    .filter((v) => v.estado === 'disponible')
    .map(toPublicCatalogVehicle);
  writeLocal(LS_PUBLIC_CATALOG_KEY, publicList);
}

export async function deleteVehicle(vehicleId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'vehicles', vehicleId));
    await deleteDoc(doc(db, 'catalogo_publico', vehicleId));
    return;
  }

  const list = readLocal<Vehicle[]>(LS_VEHICLES_KEY, []).filter(
    (v) => v.id !== vehicleId
  );
  localStorage.setItem(LS_VEHICLES_KEY, JSON.stringify(list));
  const publicList = list
    .filter((v) => v.estado === 'disponible')
    .map(toPublicCatalogVehicle);
  writeLocal(LS_PUBLIC_CATALOG_KEY, publicList);
}

/**
 * Sincroniza manualmente todo el inventario interno con la colección `catalogo_publico`.
 */
export async function syncAllPublicCatalog(vehicles: Vehicle[]): Promise<number> {
  const disponibles = vehicles.filter((v) => v.estado === 'disponible');

  if (isFirebaseConfigured && db) {
    const batch = writeBatch(db);
    for (const v of vehicles) {
      const ref = doc(db, 'catalogo_publico', v.id);
      if (v.estado === 'disponible') {
        batch.set(ref, sanitizeForFirestore(toPublicCatalogVehicle(v)));
      } else {
        batch.delete(ref);
      }
    }
    await batch.commit();
    return disponibles.length;
  }

  writeLocal(
    LS_PUBLIC_CATALOG_KEY,
    disponibles.map(toPublicCatalogVehicle)
  );
  return disponibles.length;
}

export async function getPublicWhatsAppNumber(): Promise<string> {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'configuracion_publica', 'contacto'));
      if (snap.exists() && snap.data().whatsapp) {
        return String(snap.data().whatsapp);
      }
    } catch {
      return DEFAULT_SALES_WHATSAPP;
    }
    return DEFAULT_SALES_WHATSAPP;
  }
  return localStorage.getItem(LS_PUBLIC_WHATSAPP_KEY) || DEFAULT_SALES_WHATSAPP;
}

export async function savePublicWhatsAppNumber(phone: string): Promise<void> {
  const cleaned = phone.trim() || DEFAULT_SALES_WHATSAPP;
  if (isFirebaseConfigured && db) {
    await setDoc(
      doc(db, 'configuracion_publica', 'contacto'),
      { whatsapp: cleaned, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    return;
  }
  localStorage.setItem(LS_PUBLIC_WHATSAPP_KEY, cleaned);
  notifyLocalSync();
}

export async function saveOperation(operation: ClientOperation): Promise<void> {
  const updated: ClientOperation = {
    ...operation,
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'operations', updated.id), sanitizeForFirestore(updated));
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

export async function updateOperation(operation: ClientOperation): Promise<void> {
  const updated: ClientOperation = {
    ...operation,
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    const clean = sanitizeForFirestore(updated) as unknown as UpdateData<ClientOperation>;
    await updateDoc(doc(db, 'operations', updated.id), clean);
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

export function subscribeCashSales(
  callback: (sales: CashSale[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    return onSnapshot(collection(db, 'cash_sales'), (snap) => {
      const list = snap.docs.map((d) => d.data() as CashSale);
      list.sort((a, b) => b.fechaVenta.localeCompare(a.fechaVenta));
      callback(list);
    });
  }

  const emit = () => {
    const list = readLocal<CashSale[]>(LS_CASH_SALES_KEY, []);
    list.sort((a, b) => b.fechaVenta.localeCompare(a.fechaVenta));
    callback(list);
  };
  emit();
  window.addEventListener(LOCAL_SYNC_EVENT, emit);
  return () => window.removeEventListener(LOCAL_SYNC_EVENT, emit);
}

export async function saveCashSale(sale: CashSale): Promise<void> {
  const updated: CashSale = {
    ...sale,
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'cash_sales', updated.id), sanitizeForFirestore(updated));
    return;
  }

  const list = readLocal<CashSale[]>(LS_CASH_SALES_KEY, []);
  const idx = list.findIndex((s) => s.id === updated.id);
  if (idx >= 0) {
    list[idx] = updated;
  } else {
    list.unshift(updated);
  }
  writeLocal(LS_CASH_SALES_KEY, list);
}

export async function deleteCashSale(saleId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'cash_sales', saleId));
    return;
  }

  const list = readLocal<CashSale[]>(LS_CASH_SALES_KEY, []).filter(
    (s) => s.id !== saleId
  );
  writeLocal(LS_CASH_SALES_KEY, list);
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
