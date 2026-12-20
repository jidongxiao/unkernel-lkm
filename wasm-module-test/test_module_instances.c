typedef unsigned int uint32_t;

volatile uint32_t initialized_value = 0x12345678;
volatile uint32_t uninitialized_value;

uint32_t module_get_initialized(void)
{
    return initialized_value;
}

uint32_t module_get_uninitialized(void)
{
    return uninitialized_value;
}

void module_set_values(uint32_t initialized, uint32_t uninitialized)
{
    initialized_value = initialized;
    uninitialized_value = uninitialized;
}

void module_increment(void)
{
    initialized_value++;
    uninitialized_value++;
}
