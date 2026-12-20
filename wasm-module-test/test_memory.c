typedef unsigned int uint32_t;
typedef unsigned long uintptr_t;

/*
 * The address is a 64-bit pointer because this is compiled for wasm64.
 * The memory itself will be lowered to memory32, just like Unkernel.
 */
uint32_t module_store_load(uintptr_t address, uint32_t value)
{
    volatile uint32_t *p = (volatile uint32_t *)address;
    *p = value;
    return *p;
}
