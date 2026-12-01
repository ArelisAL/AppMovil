import * as ImagePicker from "expo-image-picker";

import type { ArchivoImagen } from "../api/admin";

export type OrigenImagen = "camara" | "galeria";

const MAX_BYTES = 2 * 1024 * 1024;

/**
 * Abre la cámara o la galería y devuelve la foto lista para subir.
 * La API vuelve a validar tipo y tamaño; aquí solo se ayuda a la usuaria.
 * Devuelve null si cancela; lanza Error con un mensaje claro si algo falla.
 */
export async function elegirImagen(origen: OrigenImagen, prefijo = "tela"): Promise<ArchivoImagen | null> {
  // La galería usa el selector del sistema y no necesita permiso; la cámara sí.
  if (origen === "camara") {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) {
      throw new Error("Permite el uso de la cámara en los ajustes del celular para tomar la foto.");
    }
  }
  const opciones: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [4, 3],
    // Calidad media: las fotos del celular quedan por debajo de 2 MB.
    quality: 0.5,
  };
  const resultado =
    origen === "camara"
      ? await ImagePicker.launchCameraAsync(opciones)
      : await ImagePicker.launchImageLibraryAsync(opciones);
  if (resultado.canceled || resultado.assets.length === 0) return null;
  const foto = resultado.assets[0];
  if (foto.fileSize && foto.fileSize > MAX_BYTES) {
    throw new Error("La foto pesa más de 2 MB. Recórtala o elige otra.");
  }
  const mimeType = foto.mimeType ?? "image/jpeg";
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    throw new Error("La imagen debe ser JPG, PNG o WebP.");
  }
  const extension = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
  return { uri: foto.uri, mimeType, nombre: foto.fileName ?? `${prefijo}.${extension}` };
}
