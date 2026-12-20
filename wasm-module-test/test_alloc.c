typedef unsigned int uint32_t;
typedef unsigned long size_t;
typedef unsigned long uintptr_t;

/* Functions exported by the running Unkernel kernel. */
extern void *kw_module_alloc(size_t size);
extern void kw_module_free(const void *ptr);
extern uint32_t kw_abi_version(void);

uint32_t module_test_alloc(uint32_t value)
{
    volatile uint32_t *p =
        (volatile uint32_t *)kw_module_alloc(sizeof(uint32_t));

    if (!p)
        return 0;

    *p = value;

    uint32_t readback = *p;
    uint32_t abi = kw_abi_version();

    kw_module_free((const void *)p);

    return (abi << 24) | (readback & 0x00ffffff);
}
