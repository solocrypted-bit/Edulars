(function () {
    function addPasswordToggle(input) {
        if (input.dataset.passwordToggleEnhanced === 'true' ||
            input.dataset.passwordToggleManaged === 'true') {
            return;
        }

        input.dataset.passwordToggleEnhanced = 'true';

        const wrapper = document.createElement('div');
        wrapper.className = 'password-toggle-wrapper';
        input.parentNode.insertBefore(wrapper, input);
        wrapper.appendChild(input);

        input.style.width = '100%';
        input.style.paddingRight = '3rem';

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'password-toggle-button';
        button.setAttribute('aria-label', 'Show password');
        button.setAttribute('aria-pressed', 'false');
        button.title = 'Show password';
        button.innerHTML = '<i class="fas fa-eye" aria-hidden="true"></i>';

        button.addEventListener('click', function () {
            const isVisible = input.type === 'text';
            input.type = isVisible ? 'password' : 'text';
            button.setAttribute('aria-label', isVisible ? 'Show password' : 'Hide password');
            button.setAttribute('aria-pressed', String(!isVisible));
            button.title = isVisible ? 'Show password' : 'Hide password';

            const icon = button.querySelector('i');
            icon.classList.toggle('fa-eye', isVisible);
            icon.classList.toggle('fa-eye-slash', !isVisible);
            input.focus();
        });

        wrapper.appendChild(button);
    }

    function enhancePasswordInputs(root) {
        root.querySelectorAll('input[type="password"]').forEach(addPasswordToggle);
    }

    function initializePasswordToggles() {
        const style = document.createElement('style');
        style.textContent = `
            .password-toggle-wrapper { position: relative; width: 100%; }
            .password-toggle-wrapper input { box-sizing: border-box; }
            .password-toggle-button {
                position: absolute;
                right: 0;
                top: 50%;
                width: 3rem;
                height: calc(100% - 0.75rem);
                transform: translateY(-50%);
                border: 0;
                background: transparent;
                color: inherit;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                opacity: 0.75;
            }
            .password-toggle-button:hover,
            .password-toggle-button:focus-visible { opacity: 1; }
            .password-toggle-button:focus-visible { outline: 2px solid currentColor; outline-offset: -4px; border-radius: 0.5rem; }
        `;
        document.head.appendChild(style);

        enhancePasswordInputs(document);

        const observer = new MutationObserver(function (mutations) {
            mutations.forEach(function (mutation) {
                mutation.addedNodes.forEach(function (node) {
                    if (!(node instanceof Element)) return;
                    if (node.matches('input[type="password"]')) addPasswordToggle(node);
                    enhancePasswordInputs(node);
                });
            });
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializePasswordToggles, { once: true });
    } else {
        initializePasswordToggles();
    }
})();
