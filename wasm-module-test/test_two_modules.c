typedef unsigned int uint32_t;
typedef unsigned long size_t;
typedef unsigned long uintptr_t;

extern void *kw_module_alloc(size_t size);
extern void kw_module_free(const void *ptr);

struct module_state {
    volatile uint32_t *saved_ptr;
};

uintptr_t module_create(void)
{
    struct module_state *state =
        (struct module_state *)kw_module_alloc(sizeof(struct module_state));

    if (!state)
        return 0;

    state->saved_ptr =
        (volatile uint32_t *)kw_module_alloc(sizeof(uint32_t));

    if (!state->saved_ptr) {
        kw_module_free(state);
        return 0;
    }

    *state->saved_ptr = 0x12345678;

    return (uintptr_t)state;
}

uint32_t module_read_write(uintptr_t handle, uint32_t value)
{
    struct module_state *state = (struct module_state *)handle;

    if (!state || !state->saved_ptr)
        return 0;

    uint32_t previous = *state->saved_ptr;
    *state->saved_ptr = value;

    return previous;
}

uint32_t module_destroy(uintptr_t handle)
{
    struct module_state *state = (struct module_state *)handle;

    if (!state)
        return 0;

    kw_module_free(state->saved_ptr);
    kw_module_free(state);

    return 1;
}
