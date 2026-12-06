// Validação do cadastro e login de clientes da loja.
import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from '../../utils/password.js';

export { loginSchema } from './admin.schemas.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome').max(120, 'Nome muito longo'),
  email: z.string().trim().toLowerCase().email('E-mail inválido').max(190),
  password: z.string().min(MIN_PASSWORD_LENGTH, `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres`).max(200),
});
