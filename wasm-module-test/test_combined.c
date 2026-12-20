typedef unsigned int uint32_t;
typedef unsigned long uintptr_t;

/* Function exported by the running Unkernel kernel. */
extern uint32_t kw_abi_version(void);

uint32_t module_test(uintptr_t address, uint32_t value)
{
    volatile uint32_t *p = (volatile uint32_t *)address;

    /* Access the running kernel's imported linear memory. */
    *p = value;
    uint32_t readback = *p;

    /* Call the running kernel's exported function. */
    uint32_t abi = kw_abi_version();

    /* Encode both results for verification. */
    return (abi << 24) | (readback & 0x00ffffff);
}
