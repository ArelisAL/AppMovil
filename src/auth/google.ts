/**
 * Inicio de sesión con Google en AppMovil (portal del cliente, 08/12/2026).
 *
 * Google devuelve un ID token emitido para el cliente OAuth «web»
 * (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, el mismo que usa el Backend como
 * GOOGLE_OAUTH_CLIENT_ID). La app solo lo envía a POST /auth/google/: la API
 * verifica la firma y que el correo pertenezca a una cuenta creada por el
 * taller. La app no guarda nada de Google.
 */
import { GoogleSignin, statusCodes } from "@react-native-google-signin/google-signin";

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";

/** El botón solo aparece si la compilación tiene el ID de cliente de Google. */
export const googleDisponible = (): boolean => webClientId.length > 0;

/** Error con mensaje en español para mostrar al usuario. */
export class ErrorGoogle extends Error {}

/**
 * Abre el selector de cuentas de Google y devuelve el ID token.
 * Devuelve null si la persona cancela.
 */
export async function credencialDeGoogle(): Promise<string | null> {
  GoogleSignin.configure({ webClientId });
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Cierra la sesión anterior de Google para que siempre pueda elegir cuenta.
    await GoogleSignin.signOut().catch(() => undefined);
    const respuesta = await GoogleSignin.signIn();
    if (respuesta.type !== "success") return null;
    if (!respuesta.data.idToken) {
      throw new ErrorGoogle("Google no devolvió una credencial válida.");
    }
    return respuesta.data.idToken;
  } catch (error) {
    if (error instanceof ErrorGoogle) throw error;
    const codigo = (error as { code?: string })?.code;
    if (codigo === statusCodes.SIGN_IN_CANCELLED) return null;
    if (codigo === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new ErrorGoogle("Este celular no tiene los servicios de Google Play actualizados.");
    }
    throw new ErrorGoogle("No se pudo iniciar con Google. Inténtalo de nuevo.");
  }
}
