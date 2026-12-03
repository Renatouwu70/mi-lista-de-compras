import { auth } from '../firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface AuthErrorTranslation {
  message: string;
  needsEmailProviderGuide?: boolean;
}

export function translateFirebaseAuthError(error: unknown): AuthErrorTranslation {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return { message: 'El formato del correo electrónico no es válido.' };
    case 'auth/user-disabled':
      return { message: 'Esta cuenta se encuentra deshabilitada.' };
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return { message: 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.' };
    case 'auth/email-already-in-use':
      return { message: 'Ya existe una cuenta registrada con este correo electrónico.' };
    case 'auth/weak-password':
      return { message: 'La contraseña debe tener al menos 6 caracteres.' };
    case 'auth/operation-not-allowed':
      return {
        message:
          'El inicio de sesión con correo y contraseña aún no está habilitado en la consola de Firebase de este proyecto. Puedes habilitarlo en Firebase Console → Authentication → Sign-in method → Correo electrónico/Contraseña, o ingresar ahora con Google.',
        needsEmailProviderGuide: true,
      };
    case 'auth/popup-closed-by-user':
      return { message: 'Cerraste la ventana de inicio de sesión antes de completar el acceso.' };
    case 'auth/too-many-requests':
      return { message: 'Demasiados intentos seguidos. Espera unos minutos antes de volver a intentarlo.' };
    case 'auth/network-request-failed':
      return { message: 'Error de conexión. Verifica tu acceso a internet e inténtalo de nuevo.' };
    default:
      return {
        message:
          error instanceof Error && error.message
            ? `No se pudo completar el acceso: ${error.message}`
            : 'No se pudo completar el acceso. Inténtalo de nuevo.',
      };
  }
}
