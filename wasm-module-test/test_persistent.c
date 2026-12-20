typedef unsigned int uint32_t;
typedef unsigned long size_t;
typedef unsigned long uintptr_t;

extern void *kw_module_alloc(size_t size);
extern void kw_module_free(const void *ptr);

static volatile uint32_t *saved_ptr;

uint32_t module_alloc(void)
{
    if (saved_ptr)
        return 0;

    saved_ptr = (volatile uint32_t *)
        kw_module_alloc(sizeof(uint32_t));

    if (!saved_ptr)
        return 0;

    *saved_ptr = 0x12345678;

    return 1;
}

uint32_t module_read_write(uint32_t value)
{
    if (!saved_ptr)
        return 0;

    uint32_t previous = *saved_ptr;
    *saved_ptr = value;

    return previous;
}

uint32_t module_free(void)
{
    if (!saved_ptr)
        return 0;

    kw_module_free((const void *)saved_ptr);
    saved_ptr = 0;

    return 1;
}
