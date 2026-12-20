typedef unsigned int uint32_t;

/* Initialized data: should reside in .data */
volatile uint32_t initialized_value = 0x11111111;

/* Zero-initialized data: should reside in .bss */
volatile uint32_t zero_value;

uint32_t module_get_initialized(void)
{
    return initialized_value;
}

void module_set_initialized(uint32_t value)
{
    initialized_value = value;
}

uint32_t module_get_bss(void)
{
    return zero_value;
}

void module_set_bss(uint32_t value)
{
    zero_value = value;
}
