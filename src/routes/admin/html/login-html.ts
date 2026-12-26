// Admin login screen HTML

export function loginHtml(): string {
  return `
  <!-- ═══════ LOGIN ═══════ -->
  <div id="loginScreen" class="login-screen">
    <div class="login-card">
      <div class="login-brand">
        <span class="login-brand-icon">🌾</span>
        <h1>Agri'Gui AI</h1>
        <p>Panneau d'administration</p>
      </div>
      <div id="loginError" class="login-error">Clé API invalide. Veuillez réessayer.</div>
      <form id="loginForm">
        <div class="form-group">
          <label for="apiKeyInput">Clé API</label>
          <input type="password" id="apiKeyInput" class="form-input" placeholder="Entrez votre clé d'administration" autocomplete="off" required>
        </div>
        <label class="remember-me">
          <input type="checkbox" id="rememberMe">
          <span>Se souvenir de moi</span>
        </label>
        <button type="submit" class="btn btn-primary btn-full" id="loginBtn">
          Se connecter
        </button>
      </form>
    </div>
  </div>`;
}
