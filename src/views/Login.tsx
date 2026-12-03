import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import escudo from '../assets/escudo.png'
import { useSesion } from '../auth/AuthContext'

export function Login() {
  const { ingresar } = useSesion()
  const navegar = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await ingresar(username.trim().toLowerCase(), password)
      navegar('/socios', { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="login">
      <form className="login-tarjeta" onSubmit={enviar}>
        <img src={escudo} alt="Escudo del Club Educador de Fútbol 18" className="login-escudo" />
        <p className="login-sub">Sistema de Gestión · Secretaría</p>
        <label>Usuario
          <input autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label>Contraseña
          <input type="password" autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn-principal grande" disabled={enviando}>{enviando ? 'INGRESANDO…' : 'INGRESAR ↵'}</button>
        <p className="login-pie">Club Educador de Fútbol 18 · desde 1989</p>
      </form>
    </div>
  )
}
