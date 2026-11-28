import { API_BASE, ApiError } from './client';
import type { Job } from './types';

/** POST multipart con progreso de subida (fetch todavía no lo expone). */
export function uploadVideo(form: FormData, onProgress: (fraction: number) => void): Promise<Job> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/uploads`);
    xhr.withCredentials = true;
    xhr.responseType = 'json';
    xhr.upload.onprogress = (event) =>
      event.lengthComputable && onProgress(event.loaded / event.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response as Job);
      else if (xhr.status >= 502 || !xhr.response)
        reject(
          new ApiError('El servidor de APPGYM no está disponible.', xhr.status, 'unavailable'),
        );
      else reject(new ApiError(xhr.response.detail ?? `Error ${xhr.status}`, xhr.status));
    };
    xhr.onerror = () =>
      reject(new ApiError('No se pudo conectar con el servidor de APPGYM.', 0, 'network'));
    xhr.send(form);
  });
}
